import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { DoctorSummary, HospitalSummary, SavedItemSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { MobileHospitalMap } from '../../components/MobileHospitalMap';
import { DoctorPreferenceDiscoveryMobile } from '../../components/DoctorPreferenceDiscoveryMobile';
import { AmbientBackdrop, ProvenancePill, ScreenHeader, formatINR, mColors } from '../../components/ui';

type FilterType = 'ALL' | 'GOVERNMENT' | 'PRIVATE';
type MobileHospitalItem = HospitalSummary & {
  latitude?: number | null;
  longitude?: number | null;
  geolocationMetadata?: { source?: string; verified?: boolean } | null;
};

export default function DiscoverTab() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; tab?: string; specialty?: string }>();
  const [mode, setMode] = useState<'hospitals' | 'doctors'>(
    params.tab === 'doctors' ? 'doctors' : 'hospitals',
  );
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [city, setCity] = useState('Bhopal');
  const [search, setSearch] = useState(params.q || params.specialty || '');
  const [typeFilter, setTypeFilter] = useState<FilterType>('ALL');
  const [hospitals, setHospitals] = useState<MobileHospitalItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('q', search.trim());
      if (city.trim()) qs.set('city', city.trim());
      if (mode === 'hospitals' && typeFilter !== 'ALL') qs.set('type', typeFilter);

      const [listRes, savedRes] = await Promise.all([
        mode === 'hospitals'
          ? mobileApiRequest<{ items: MobileHospitalItem[] }>(`/hospitals?${qs.toString()}`)
          : mobileApiRequest<{ items: DoctorSummary[] }>(`/doctors?${qs.toString()}`),
        mobileApiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items').catch(() => ({
          items: [],
        })),
      ]);

      if (mode === 'hospitals') {
        setHospitals(listRes.items as MobileHospitalItem[]);
      } else {
        setDoctors(listRes.items as DoctorSummary[]);
      }
      setSavedIds(new Set(savedRes.items.map((s) => s.itemId)));
    } catch {
      // keep honest empty state
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [mode, typeFilter]);

  const toggleSave = async (itemType: 'HOSPITAL' | 'DOCTOR', itemId: string) => {
    try {
      if (savedIds.has(itemId)) {
        const res = await mobileApiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items');
        const found = res.items.find((s) => s.itemId === itemId);
        if (found) {
          await mobileApiRequest(`/users/me/saved-items/${found.id}`, { method: 'DELETE' });
        }
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(itemId);
          return next;
        });
      } else {
        await mobileApiRequest('/users/me/saved-items', {
          method: 'POST',
          body: JSON.stringify({ itemType, itemId }),
        });
        setSavedIds((prev) => new Set(prev).add(itemId));
      }
    } catch (err) {
      Alert.alert('Unable to update saved item', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );
  };

  const selectedHospital = selectedId ? hospitals.find((h) => h.id === selectedId) : null;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader
        title={mode === 'hospitals' ? 'Find Hospitals' : 'Find Doctors'}
        showBack={false}
        right={
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {mode === 'hospitals' && (
              <TouchableOpacity
                style={[s.modeToggle, { backgroundColor: viewMode === 'map' ? mColors.emerald : mColors.tealLight }]}
                onPress={() => setViewMode((v) => (v === 'map' ? 'list' : 'map'))}
              >
                <Text style={[s.modeToggleText, { color: viewMode === 'map' ? '#FFF' : mColors.emerald }]}>
                  {viewMode === 'map' ? 'List' : 'Map'}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={s.modeToggle}
              onPress={() => setMode((m) => (m === 'hospitals' ? 'doctors' : 'hospitals'))}
            >
              <Text style={s.modeToggleText}>{mode === 'hospitals' ? 'Doctors' : 'Hospitals'}</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={s.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={mColors.emerald}
            onRefresh={() => {
              setRefreshing(true);
              void loadData();
            }}
          />
        }
      >
        <View style={s.demoBanner}>
          <Ionicons name="information-circle" size={14} color="#9A6012" />
          <Text style={s.demoBannerText}>
            DEMO DATA — Bhopal approximate coordinates. Not verified real locations.
          </Text>
        </View>

        {/* Preference-based discovery step when browsing Doctors */}
        {mode === 'doctors' && (
          <DoctorPreferenceDiscoveryMobile
            savedIds={savedIds}
            onToggleSave={(type, id) => void toggleSave(type, id)}
          />
        )}

        {/* Location input */}
        <View style={s.inputBar}>
          <Ionicons name="location" size={18} color={mColors.emerald} />
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="City (default: Bhopal)"
            placeholderTextColor={mColors.muted}
            style={s.input}
            onSubmitEditing={() => void loadData()}
          />
        </View>

        {/* Search input */}
        <View style={s.inputBar}>
          <Ionicons name="search" size={18} color={mColors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              mode === 'hospitals'
                ? 'Search hospital by name or specialty...'
                : 'Search doctor or specialty...'
            }
            placeholderTextColor={mColors.muted}
            style={s.input}
            onSubmitEditing={() => void loadData()}
          />
          <TouchableOpacity onPress={() => void loadData()}>
            <Ionicons name="arrow-forward-circle" size={26} color={mColors.emerald} />
          </TouchableOpacity>
        </View>

        {/* Filter Chips */}
        {mode === 'hospitals' && (
          <View style={s.chipRow}>
            {(['ALL', 'GOVERNMENT', 'PRIVATE'] as FilterType[]).map((f) => {
              const active = typeFilter === f;
              return (
                <TouchableOpacity
                  key={f}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => setTypeFilter(f)}
                >
                  <Ionicons
                    name={f === 'ALL' ? 'options' : 'business-outline'}
                    size={13}
                    color={active ? '#FFFFFF' : mColors.ink}
                  />
                  <Text style={[s.chipText, active && s.chipTextActive]}>
                    {f === 'ALL' ? 'All' : f === 'GOVERNMENT' ? 'Government' : 'Private'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Interactive OpenStreetMap View */}
        {mode === 'hospitals' && viewMode === 'map' && hospitals.length > 0 && (
          <View>
            <MobileHospitalMap
              hospitals={hospitals.map((h) => ({
                id: h.id,
                name: h.name,
                locality: h.locality,
                city: h.city,
                latitude: typeof h.latitude === 'number' ? h.latitude : h.location?.coordinates?.[1] ?? null,
                longitude: typeof h.longitude === 'number' ? h.longitude : h.location?.coordinates?.[0] ?? null,
                hospitalType: h.hospitalType,
                distanceKm: h.distanceKm,
                isDemo: h.geolocationMetadata?.source === 'SYNTHETIC_DEMO',
                verified: h.geolocationMetadata?.verified,
              }))}
              selectedId={selectedId}
              height={280}
              onSelect={(id) => setSelectedId(id)}
            />
            {selectedHospital && (
              <TouchableOpacity
                style={s.selectedPreview}
                onPress={() => router.push(`/hospitals/${selectedHospital.id}` as never)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.previewTitle} numberOfLines={1}>{selectedHospital.name}</Text>
                  <Text style={s.previewSub}>{selectedHospital.locality}, {selectedHospital.city}</Text>
                </View>
                <Text style={s.previewAction}>Details →</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {compareIds.length > 0 && mode === 'hospitals' && (
          <View style={s.compareBar}>
            <Text style={s.compareBarText}>{compareIds.length} selected (max 4)</Text>
            <TouchableOpacity
              disabled={compareIds.length < 2}
              style={[s.compareBtn, compareIds.length < 2 && { opacity: 0.5 }]}
              onPress={() => router.push(`/hospitals/compare?ids=${compareIds.join(',')}` as never)}
            >
              <Text style={s.compareBtnText}>Compare on Map</Text>
            </TouchableOpacity>
          </View>
        )}

        {loading ? (
          <ActivityIndicator color={mColors.emerald} style={{ marginTop: 28 }} />
        ) : mode === 'hospitals' ? (
          hospitals.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="business-outline" size={30} color={mColors.teal} />
              <Text style={s.emptyTitle}>No hospitals found</Text>
              <Text style={s.emptySub}>
                MedOnly never fabricates live listings. Try clearing city or filter criteria.
              </Text>
            </View>
          ) : (
            hospitals.map((h) => {
              const isSaved = savedIds.has(h.id);
              const inCompare = compareIds.includes(h.id);
              const isSelected = selectedId === h.id;
              return (
                <TouchableOpacity
                  key={h.id}
                  style={[s.card, isSelected && s.cardSelected]}
                  activeOpacity={0.86}
                  onPress={() => {
                    setSelectedId(h.id);
                    router.push(`/hospitals/${h.id}` as never);
                  }}
                >
                  <View style={s.thumb}>
                    <Ionicons name="business" size={26} color={mColors.emerald} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.cardTop}>
                      <Text style={s.cardTitle} numberOfLines={1}>
                        {h.name}
                      </Text>
                      <TouchableOpacity onPress={() => void toggleSave('HOSPITAL', h.id)}>
                        <Ionicons
                          name={isSaved ? 'heart' : 'heart-outline'}
                          size={20}
                          color={isSaved ? mColors.pink : mColors.muted}
                        />
                      </TouchableOpacity>
                    </View>
                    <Text style={s.cardMeta}>
                      {h.hospitalType.replace(/_/g, ' ')} • {h.locality ? `${h.locality}, ` : ''}{h.city}
                    </Text>
                    <View style={s.metaRow}>
                      <ProvenancePill status={h.provenance?.verificationStatus} />
                      <TouchableOpacity
                        style={[s.cmpPill, inCompare && s.cmpPillActive]}
                        onPress={() => toggleCompare(h.id)}
                      >
                        <Text style={[s.cmpPillText, inCompare && { color: '#FFF' }]}>
                          {inCompare ? 'Added' : '+ Compare'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )
        ) : doctors.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="medkit-outline" size={30} color={mColors.teal} />
            <Text style={s.emptyTitle}>No doctors found</Text>
            <Text style={s.emptySub}>Try searching a different specialty or city.</Text>
          </View>
        ) : (
          doctors.map((d) => {
            const isSaved = savedIds.has(d.id);
            return (
              <View key={d.id} style={s.card}>
                <View style={[s.thumb, { backgroundColor: mColors.amberBg }]}>
                  <Ionicons name="person" size={26} color={mColors.amber} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.cardTop}>
                    <Text style={s.cardTitle} numberOfLines={1}>
                      {d.fullName}
                    </Text>
                    <TouchableOpacity onPress={() => void toggleSave('DOCTOR', d.id)}>
                      <Ionicons
                        name={isSaved ? 'heart' : 'heart-outline'}
                        size={20}
                        color={isSaved ? mColors.pink : mColors.muted}
                      />
                    </TouchableOpacity>
                  </View>
                  <Text style={[s.cardMeta, { color: mColors.emerald, fontWeight: '700' }]}>
                    {d.specialty}
                  </Text>
                  <Text style={s.cardMeta}>
                    {d.city} • Fee: {formatINR(d.consultationFee)}
                  </Text>
                  <View style={s.metaRow}>
                    <ProvenancePill status={d.provenance?.verificationStatus} />
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 16, paddingBottom: 120 },
  modeToggle: {
    backgroundColor: mColors.tealLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modeToggleText: { fontSize: 12, fontWeight: '700', color: mColors.emerald },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF4E4',
    borderColor: '#F2A34A55',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
  },
  demoBannerText: { flex: 1, fontSize: 11, fontWeight: '600', color: '#9A6012' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 14,
    minHeight: 46,
    marginBottom: 10,
  },
  input: { flex: 1, fontSize: 14, color: mColors.ink },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 12, marginTop: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: mColors.border,
  },
  chipActive: { backgroundColor: mColors.emerald, borderColor: mColors.emerald },
  chipText: { fontSize: 12.5, fontWeight: '700', color: mColors.ink },
  chipTextActive: { color: '#FFFFFF' },
  selectedPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFFAF6',
    borderColor: mColors.emerald,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  previewTitle: { fontSize: 13, fontWeight: '800', color: mColors.ink },
  previewSub: { fontSize: 11.5, color: mColors.secondary },
  previewAction: { fontSize: 12, fontWeight: '800', color: mColors.emerald },
  compareBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#DDF8EE',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  compareBarText: { fontSize: 12, fontWeight: '700', color: '#087B70' },
  compareBtn: { backgroundColor: '#087B70', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  compareBtnText: { fontSize: 12, fontWeight: '700', color: '#FFF' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 13,
    marginBottom: 11,
    shadowColor: '#0A7F64',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  cardSelected: { borderColor: mColors.emerald, borderWidth: 1.5, backgroundColor: '#F4FBF8' },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: mColors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: mColors.ink },
  cardMeta: { fontSize: 12, color: mColors.secondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 7 },
  cmpPill: {
    backgroundColor: '#F1F5F6',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  cmpPillActive: { backgroundColor: '#087B70' },
  cmpPillText: { fontSize: 10.5, fontWeight: '700', color: mColors.ink },
  empty: {
    marginTop: 24,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 28,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: mColors.ink, marginTop: 10 },
  emptySub: { fontSize: 12.5, color: mColors.secondary, textAlign: 'center', marginTop: 4 },
});
