import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { CostEstimateResult, RoomCategory, TreatmentSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import {
  AmbientBackdrop,
  MedButton,
  MedCard,
  ProvenancePill,
  ScreenHeader,
  formatINR,
  mColors,
} from '../../components/ui';

const ROOMS: Array<{ key: RoomCategory; label: string }> = [
  { key: 'GENERAL_WARD', label: 'General Ward' },
  { key: 'SHARED_ROOM', label: 'Shared Room' },
  { key: 'PRIVATE_ROOM', label: 'Private Room' },
  { key: 'DELUXE_ROOM', label: 'Deluxe Room' },
  { key: 'ICU', label: 'ICU' },
];

export default function CostEstimateScreen() {
  const router = useRouter();
  const [treatments, setTreatments] = useState<TreatmentSummary[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [city, setCity] = useState('Indore');
  const [room, setRoom] = useState<RoomCategory>('PRIVATE_ROOM');
  const [result, setResult] = useState<CostEstimateResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await mobileApiRequest<{ items: TreatmentSummary[] }>('/treatments');
        setTreatments(res.items);
        if (res.items[0]) setSelectedId(res.items[0].id);
      } catch {
        setTreatments([]);
      }
    })();
  }, []);

  const estimate = async () => {
    if (!selectedId) return;
    setLoading(true);
    try {
      const data = await mobileApiRequest<CostEstimateResult>('/cost-estimator/estimate', {
        method: 'POST',
        body: JSON.stringify({ treatmentId: selectedId, city: city.trim() || 'Indore', roomCategory: room }),
      });
      setResult(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedId) void estimate();
  }, [selectedId, room]);

  const selectedTreatment = treatments.find((t) => t.id === selectedId);

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title="Treatment Cost Estimate" />
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        {/* Selected Procedure Card */}
        <MedCard style={s.selectedCard}>
          <View style={s.procIcon}>
            <Ionicons name="pulse" size={24} color={mColors.emerald} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.procName}>{selectedTreatment?.name || 'Select a treatment'}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
              {selectedTreatment && (
                <View style={s.catChip}>
                  <Text style={s.catText}>{selectedTreatment.category}</Text>
                </View>
              )}
            </View>
          </View>
        </MedCard>

        {/* Treatment Selector Chips */}
        {treatments.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {treatments.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[s.selectPill, selectedId === t.id && s.selectPillActive]}
                  onPress={() => setSelectedId(t.id)}
                >
                  <Text style={[s.selectPillText, selectedId === t.id && { color: '#FFFFFF' }]}>
                    {t.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}

        {/* City input */}
        <View style={s.inputRow}>
          <Ionicons name="location-outline" size={18} color={mColors.emerald} />
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="City (e.g., Indore)"
            placeholderTextColor={mColors.muted}
            style={s.input}
            onSubmitEditing={() => void estimate()}
          />
        </View>

        {/* Room selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {ROOMS.map((r) => (
              <TouchableOpacity
                key={r.key}
                style={[s.selectPill, room === r.key && s.selectPillActive]}
                onPress={() => setRoom(r.key)}
              >
                <Text style={[s.selectPillText, room === r.key && { color: '#FFFFFF' }]}>
                  {r.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Estimate Highlight */}
        {loading ? (
          <ActivityIndicator color={mColors.emerald} style={{ marginVertical: 20 }} />
        ) : result?.available ? (
          <>
            <View style={s.estimateBox}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={s.estimateLabel}>Estimated Treatment Cost</Text>
                <ProvenancePill status={result.sourceInformation[0]?.verificationStatus} />
              </View>
              <Text style={s.estimateRange}>
                {formatINR(result.minimumCost)} – {formatINR(result.maximumCost)}
              </Text>
              <Text style={s.estimateScope}>
                {result.city} • {result.roomCategory.replace(/_/g, ' ')}
              </Text>
            </View>

            <MedCard>
              <Text style={s.breakTitle}>Cost Breakdown (Estimated)</Text>
              {result.costComponents.map((c, idx) => (
                <View key={c.name} style={[s.breakRow, idx < result.costComponents.length - 1 && s.rowBorder]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.breakLabel}>{c.label}</Text>
                  </View>
                  <Text style={s.breakVal}>
                    {formatINR(c.minimumAmount)} – {formatINR(c.maximumAmount)}
                  </Text>
                </View>
              ))}
            </MedCard>
          </>
        ) : (
          <MedCard>
            <Text style={s.breakTitle}>Estimate unavailable</Text>
            <Text style={{ fontSize: 13, color: mColors.secondary, lineHeight: 19 }}>
              {result?.reason || 'No active pricing records found for this selection. MedOnly never fabricates quotes.'}
            </Text>
          </MedCard>
        )}

        <MedButton
          title="Compare Hospitals"
          icon="git-compare-outline"
          onPress={() => router.push('/(tabs)/discover')}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 16, paddingBottom: 32 },
  selectedCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  procIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: mColors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  procName: { fontSize: 16, fontWeight: '800', color: mColors.ink },
  catChip: { backgroundColor: mColors.blueBg, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  catText: { fontSize: 11, fontWeight: '700', color: mColors.blue },
  selectPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  selectPillActive: { backgroundColor: mColors.emerald, borderColor: mColors.emerald },
  selectPillText: { fontSize: 12.5, fontWeight: '700', color: mColors.ink },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 14,
    minHeight: 46,
    marginBottom: 12,
  },
  input: { flex: 1, fontSize: 14, color: mColors.ink },
  estimateBox: {
    backgroundColor: '#DFF7EF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#BEEBD9',
    padding: 18,
    marginBottom: 14,
  },
  estimateLabel: { fontSize: 12.5, fontWeight: '700', color: '#24584C' },
  estimateRange: { fontSize: 28, fontWeight: '800', color: mColors.emeraldDark, marginTop: 8 },
  estimateScope: { fontSize: 12, color: '#395A52', marginTop: 4 },
  breakTitle: { fontSize: 15, fontWeight: '800', color: mColors.ink, marginBottom: 10 },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: mColors.border },
  breakLabel: { fontSize: 13.5, color: mColors.ink, fontWeight: '500' },
  breakVal: { fontSize: 13, color: mColors.ink, fontWeight: '700' },
});
