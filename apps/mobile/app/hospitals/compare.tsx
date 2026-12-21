import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { mobileApiRequest } from '../../services/api';
import { MobileHospitalMap } from '../../components/MobileHospitalMap';
import { ScreenHeader, formatINR, mColors } from '../../components/ui';

interface CompareRow {
  id: string;
  name: string;
  hospitalType: string;
  locality?: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  distanceKm?: number | null;
  specialties?: string[];
  facilities?: string[];
  verifiedRating?: number | null;
  consultationFeeRange?: { min: number; max: number } | null;
  treatmentCostRange?: { min: number; max: number } | null;
  geolocationMetadata?: { source?: string; verified?: boolean } | null;
}

export default function HospitalCompareScreen() {
  const params = useLocalSearchParams<{ ids?: string }>();
  const ids = (params.ids || '').split(',').filter(Boolean).slice(0, 4);
  const [items, setItems] = useState<CompareRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (ids.length < 2) {
        setLoading(false);
        return;
      }
      try {
        const res = await mobileApiRequest<{ items: CompareRow[] }>('/hospitals/compare', {
          method: 'POST',
          body: JSON.stringify({ hospitalIds: ids }),
        });
        setItems(res.items || []);
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [params.ids]);

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScreenHeader title="Compare Hospitals" />
      <ScrollView contentContainerStyle={s.container}>
        {loading ? (
          <ActivityIndicator color={mColors.emerald} style={{ marginTop: 40 }} />
        ) : items.length < 2 ? (
          <Text style={s.empty}>Select at least 2 hospitals from Discover to compare.</Text>
        ) : (
          <>
            <MobileHospitalMap
              hospitals={items.map((h) => ({
                id: h.id,
                name: h.name,
                locality: h.locality,
                city: h.city,
                latitude: h.latitude ?? null,
                longitude: h.longitude ?? null,
                isDemo: h.geolocationMetadata?.source === 'SYNTHETIC_DEMO',
                verified: h.geolocationMetadata?.verified,
              }))}
              compareMode
              height={260}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                <View style={s.headerRow}>
                  <Text style={[s.cell, s.factorCell, s.headerText]}>Factor</Text>
                  {items.map((h, i) => (
                    <Text key={h.id} style={[s.cell, s.headerText]} numberOfLines={2}>
                      #{i + 1} {h.name}
                    </Text>
                  ))}
                </View>
                {[
                  { label: 'Locality', get: (h: CompareRow) => `${h.locality || ''}, ${h.city}` },
                  { label: 'Type', get: (h: CompareRow) => h.hospitalType.replace(/_/g, ' ') },
                  {
                    label: 'Location Status',
                    get: (h: CompareRow) =>
                      h.geolocationMetadata?.source === 'SYNTHETIC_DEMO'
                        ? 'SYNTHETIC DEMO'
                        : h.geolocationMetadata?.verified
                          ? 'VERIFIED'
                          : 'UNVERIFIED',
                  },
                  {
                    label: 'Consultation Fee',
                    get: (h: CompareRow) =>
                      h.consultationFeeRange
                        ? `${formatINR(h.consultationFeeRange.min)} – ${formatINR(h.consultationFeeRange.max)}`
                        : 'Not available',
                  },
                  {
                    label: 'Treatment Range',
                    get: (h: CompareRow) =>
                      h.treatmentCostRange
                        ? `${formatINR(h.treatmentCostRange.min)} – ${formatINR(h.treatmentCostRange.max)}`
                        : 'Not available',
                  },
                  {
                    label: 'Verified Rating',
                    get: (h: CompareRow) => (h.verifiedRating !== null && h.verifiedRating !== undefined ? String(h.verifiedRating) : 'Not available'),
                  },
                  { label: 'Specialties', get: (h: CompareRow) => (h.specialties ?? []).slice(0, 3).join(', ') || 'Not available' },
                  { label: 'Facilities', get: (h: CompareRow) => (h.facilities ?? []).slice(0, 3).join(', ') || 'Not available' },
                ].map((row) => (
                  <View key={row.label} style={s.row}>
                    <Text style={[s.cell, s.factorCell, s.factorText]}>{row.label}</Text>
                    {items.map((h) => (
                      <Text key={h.id} style={s.cell}>{row.get(h)}</Text>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { padding: 16, paddingBottom: 60 },
  empty: { textAlign: 'center', color: mColors.secondary, marginTop: 40, fontSize: 13 },
  headerRow: { flexDirection: 'row', backgroundColor: '#DDF8EE', borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: mColors.border, backgroundColor: '#FFF' },
  cell: { width: 145, padding: 10, fontSize: 12, color: mColors.ink },
  factorCell: { width: 120, backgroundColor: '#F8FBFA' },
  headerText: { fontWeight: '800', color: '#087B70' },
  factorText: { fontWeight: '700', color: mColors.secondary },
});
