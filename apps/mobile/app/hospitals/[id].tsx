import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { HospitalSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { MobileHospitalMap } from '../../components/MobileHospitalMap';
import { MedButton, MedCard, ProvenancePill, mColors } from '../../components/ui';

type DetailTab = 'Overview' | 'Facilities' | 'Specialties';

export default function HospitalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [hospital, setHospital] = useState<HospitalSummary | null>(null);
  const [tab, setTab] = useState<DetailTab>('Overview');
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await mobileApiRequest<{ hospital: HospitalSummary }>(`/hospitals/${id}`);
        if (active) setHospital(res.hospital);
      } catch {
        if (active) setHospital(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async () => {
    if (!hospital) return;
    try {
      await mobileApiRequest('/users/me/saved-items', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'HOSPITAL', itemId: hospital.id }),
      });
      setSaved(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <ActivityIndicator size="large" color={mColors.emerald} style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  if (!hospital) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: mColors.ink }}>Hospital not found</Text>
          <MedButton title="Go Back" onPress={() => router.back()} style={{ marginTop: 16 }} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {/* Hero Banner */}
        <View style={s.hero}>
          <View style={s.heroTopBar}>
            <TouchableOpacity style={s.circleBtn} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={20} color={mColors.ink} />
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity style={s.circleBtn} onPress={() => void handleSave()}>
                <Ionicons name={saved ? 'heart' : 'heart-outline'} size={20} color={saved ? mColors.pink : mColors.ink} />
              </TouchableOpacity>
              <TouchableOpacity
                style={s.circleBtn}
                onPress={() => void Share.share({ message: `${hospital.name} — ${hospital.address}, ${hospital.city}` })}
              >
                <Ionicons name="share-outline" size={20} color={mColors.ink} />
              </TouchableOpacity>
            </View>
          </View>
          <View style={s.heroCenterIcon}>
            <Ionicons name="business" size={54} color={mColors.emerald} />
          </View>
        </View>

        <View style={s.body}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text style={s.name}>{hospital.name}</Text>
            <ProvenancePill status={hospital.provenance?.verificationStatus} />
          </View>
          <Text style={s.type}>{hospital.hospitalType.replace(/_/g, ' ')}</Text>

          {/* Action Icon Row */}
          <View style={s.actionsRow}>
            {[
              {
                label: 'Call',
                icon: 'call-outline' as const,
                onPress: () =>
                  hospital.phone
                    ? void Linking.openURL(`tel:${hospital.phone}`)
                    : Alert.alert('Unavailable', 'Phone number not listed in this record.'),
              },
              {
                label: 'Directions',
                icon: 'navigate-outline' as const,
                onPress: () =>
                  void Linking.openURL(
                    `https://maps.google.com/?q=${encodeURIComponent(`${hospital.name}, ${hospital.city}`)}`,
                  ),
              },
              {
                label: 'Website',
                icon: 'globe-outline' as const,
                onPress: () =>
                  hospital.website
                    ? void Linking.openURL(hospital.website)
                    : Alert.alert('Unavailable', 'Website not listed in this record.'),
              },
              {
                label: 'Share',
                icon: 'share-social-outline' as const,
                onPress: () => void Share.share({ message: `${hospital.name}, ${hospital.city}` }),
              },
            ].map((a) => (
              <TouchableOpacity key={a.label} style={s.actionBtn} onPress={a.onPress}>
                <View style={s.actionIcon}>
                  <Ionicons name={a.icon} size={20} color={mColors.emerald} />
                </View>
                <Text style={s.actionLabel}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Tabs */}
          <View style={s.tabsRow}>
            {(['Overview', 'Facilities', 'Specialties'] as DetailTab[]).map((t) => (
              <TouchableOpacity
                key={t}
                style={[s.tabBtn, tab === t && s.tabBtnActive]}
                onPress={() => setTab(t)}
              >
                <Text style={[s.tabText, tab === t && s.tabTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {tab === 'Overview' && (
            <View style={{ gap: 12 }}>
              <MobileHospitalMap
                hospitals={[
                  {
                    id: hospital.id,
                    name: hospital.name,
                    locality: hospital.locality,
                    city: hospital.city,
                    latitude: hospital.location?.coordinates?.[1] ?? null,
                    longitude: hospital.location?.coordinates?.[0] ?? null,
                    isDemo: hospital.provenance?.verificationStatus === 'DEMO_ILLUSTRATIVE',
                  },
                ]}
                selectedId={hospital.id}
                height={190}
              />
              <MedCard>
                <Text style={s.cardHeading}>About Hospital</Text>
                <View style={s.infoRow}>
                  <Ionicons name="location-outline" size={18} color={mColors.emerald} />
                  <Text style={s.infoText}>
                    {hospital.address}, {hospital.city}, {hospital.state}
                  </Text>
                </View>
                <View style={s.infoRow}>
                  <Ionicons name="call-outline" size={18} color={mColors.emerald} />
                  <Text style={s.infoText}>{hospital.phone || 'Not listed'}</Text>
                </View>
                <View style={s.infoRow}>
                  <Ionicons name="information-circle-outline" size={18} color={mColors.emerald} />
                  <Text style={s.infoText}>Source: {hospital.provenance?.sourceName}</Text>
                </View>
              </MedCard>
            </View>
          )}

          {tab === 'Facilities' && (
            <MedCard>
              <Text style={s.cardHeading}>Available Facilities</Text>
              <View style={s.tagWrap}>
                {(hospital.facilities.length ? hospital.facilities : ['Not specified']).map((f) => (
                  <View key={f} style={s.tag}>
                    <Text style={s.tagText}>{f}</Text>
                  </View>
                ))}
              </View>
            </MedCard>
          )}

          {tab === 'Specialties' && (
            <MedCard>
              <Text style={s.cardHeading}>Specialties</Text>
              <View style={s.tagWrap}>
                {(hospital.specialties.length ? hospital.specialties : ['General Medicine']).map((sp) => (
                  <View key={sp} style={s.tag}>
                    <Text style={s.tagText}>{sp}</Text>
                  </View>
                ))}
              </View>
            </MedCard>
          )}
        </View>
      </ScrollView>

      <View style={s.footer}>
        <MedButton
          title="Compare with Others"
          icon="git-compare-outline"
          onPress={() => router.push('/costs')}
        />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  hero: { height: 210, backgroundColor: '#DCF5EC', paddingHorizontal: 16, paddingTop: 10 },
  heroTopBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCenterIcon: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: {
    backgroundColor: mColors.canvas,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -22,
    paddingHorizontal: 18,
    paddingTop: 20,
  },
  name: { flex: 1, fontSize: 21, fontWeight: '800', color: mColors.ink },
  type: { fontSize: 13, color: mColors.secondary, marginTop: 3 },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 18 },
  actionBtn: { alignItems: 'center', gap: 6, flex: 1 },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: mColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontSize: 11.5, fontWeight: '600', color: mColors.ink },
  tabsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tabBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: mColors.border,
  },
  tabBtnActive: { backgroundColor: mColors.emerald, borderColor: mColors.emerald },
  tabText: { fontSize: 12.5, fontWeight: '700', color: mColors.secondary },
  tabTextActive: { color: '#FFFFFF' },
  cardHeading: { fontSize: 15, fontWeight: '800', color: mColors.ink, marginBottom: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  infoText: { flex: 1, fontSize: 13.5, color: mColors.secondary, lineHeight: 19 },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { backgroundColor: mColors.tealLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  tagText: { fontSize: 12, fontWeight: '700', color: mColors.emerald },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingBottom: 24,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopWidth: 1,
    borderTopColor: mColors.border,
  },
});
