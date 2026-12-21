import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type {
  DoctorDiscoveryOptions,
  DoctorDiscoveryPreference,
  DoctorDiscoveryResult,
} from '@medonly/shared-types';
import { mobileApiRequest } from '../services/api';
import { MobileHospitalMap } from './MobileHospitalMap';
import { ProvenancePill, formatINR, mColors } from './ui';

interface Props {
  savedIds: Set<string>;
  onToggleSave: (itemType: 'HOSPITAL' | 'DOCTOR', itemId: string) => void;
}

const PREF_OPTIONS: Array<{
  value: DoctorDiscoveryPreference;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { value: 'LOCATION', label: 'Location', desc: 'City, area or locality', icon: 'location-outline' },
  { value: 'DISTANCE', label: 'Distance', desc: 'Within chosen km radius', icon: 'navigate-outline' },
  { value: 'SERVICES', label: 'Services', desc: 'Healthcare services needed', icon: 'medkit-outline' },
  { value: 'SPECIALITY', label: 'Speciality', desc: 'Medical speciality match', icon: 'medical-outline' },
];

export function DoctorPreferenceDiscoveryMobile({ savedIds, onToggleSave }: Props) {
  const router = useRouter();
  const [preference, setPreference] = useState<DoctorDiscoveryPreference | ''>('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [options, setOptions] = useState<DoctorDiscoveryOptions | null>(null);
  const [city, setCity] = useState('Bhopal');
  const [locality, setLocality] = useState('');
  const [pincode, setPincode] = useState('');
  const [radiusKm, setRadiusKm] = useState(5);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedSpeciality, setSelectedSpeciality] = useState('');
  const [specSearch, setSpecSearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DoctorDiscoveryResult | null>(null);

  useEffect(() => {
    mobileApiRequest<DoctorDiscoveryOptions>('/doctors/discovery/options')
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const runDiscovery = async () => {
    if (!preference) {
      setError('Select one preference first.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const filters: Record<string, unknown> = {};
      if (preference === 'LOCATION') {
        if (city.trim()) filters.city = city.trim();
        if (locality.trim()) filters.locality = locality.trim();
        if (pincode.trim()) filters.pincode = pincode.trim();
      } else if (preference === 'DISTANCE') {
        filters.radiusKm = radiusKm;
        if (city.trim()) filters.city = city.trim();
        else {
          setError('Enter a city manually (GPS coordinates require native location module).');
          setLoading(false);
          return;
        }
      } else if (preference === 'SERVICES') {
        if (selectedServices.length === 0) {
          setError('Select at least one healthcare service.');
          setLoading(false);
          return;
        }
        filters.services = selectedServices;
        if (city.trim()) filters.city = city.trim();
      } else if (preference === 'SPECIALITY') {
        if (!selectedSpeciality) {
          setError('Select a medical speciality.');
          setLoading(false);
          return;
        }
        filters.speciality = selectedSpeciality;
        if (city.trim()) filters.city = city.trim();
      }

      const res = await mobileApiRequest<DoctorDiscoveryResult>('/doctors/discovery/search', {
        method: 'POST',
        body: JSON.stringify({ preference, filters, page: 1, limit: 20 }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discovery search failed.');
    } finally {
      setLoading(false);
    }
  };

  const selectedMeta = PREF_OPTIONS.find((p) => p.value === preference);
  const filteredSpecs = (options?.specialities ?? []).filter((sp) =>
    specSearch.trim() ? sp.toLowerCase().includes(specSearch.trim().toLowerCase()) : true,
  );
  const mapHospitals = (result?.hospitals ?? []).filter((h) => h.hasValidCoordinates);

  return (
    <View style={s.wrap}>
      <View style={s.card}>
        <Text style={s.heading}>How would you like to find a doctor?</Text>
        <Text style={s.sub}>
          Choose what matters most to you. We&apos;ll recommend suitable doctors and hospitals.
        </Text>

        {/* Dropdown trigger */}
        <TouchableOpacity
          style={s.dropdown}
          onPress={() => setDropdownOpen((o) => !o)}
          activeOpacity={0.85}
        >
          <View style={s.dropdownLeft}>
            <Ionicons
              name={selectedMeta?.icon ?? 'search-outline'}
              size={18}
              color={selectedMeta ? mColors.emerald : mColors.muted}
            />
            <View style={{ flex: 1 }}>
              <Text style={[s.dropdownLabel, !selectedMeta && { color: mColors.muted }]}>
                {selectedMeta ? selectedMeta.label : 'Select a preference...'}
              </Text>
              {selectedMeta && <Text style={s.dropdownDesc}>{selectedMeta.desc}</Text>}
            </View>
          </View>
          <Ionicons
            name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={mColors.muted}
          />
        </TouchableOpacity>

        {dropdownOpen && (
          <View style={s.menu}>
            {PREF_OPTIONS.map((opt) => {
              const active = preference === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[s.menuItem, active && s.menuItemActive]}
                  onPress={() => {
                    setPreference(opt.value);
                    setDropdownOpen(false);
                    setResult(null);
                    setError('');
                  }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={18}
                    color={active ? mColors.emerald : mColors.ink}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.menuTitle}>{opt.label}</Text>
                    <Text style={s.menuDesc}>{opt.desc}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Dynamic Inputs */}
        {preference === 'LOCATION' && (
          <View style={s.section}>
            <Text style={s.prompt}>Where would you like to find a doctor?</Text>
            <TextInput value={city} onChangeText={setCity} placeholder="City (e.g., Bhopal)" placeholderTextColor={mColors.muted} style={s.input} />
            <TextInput value={locality} onChangeText={setLocality} placeholder="Locality (optional, e.g., MP Nagar)" placeholderTextColor={mColors.muted} style={s.input} />
            <TextInput value={pincode} onChangeText={setPincode} placeholder="PIN code (optional)" placeholderTextColor={mColors.muted} style={s.input} keyboardType="number-pad" />
          </View>
        )}

        {preference === 'DISTANCE' && (
          <View style={s.section}>
            <Text style={s.prompt}>How far are you willing to travel?</Text>
            <Text style={s.note}>
              GPS permission is optional; enter your city below to search without exact distance claims.
            </Text>
            <TextInput value={city} onChangeText={setCity} placeholder="City (manual fallback)" placeholderTextColor={mColors.muted} style={s.input} />
            <View style={s.chipRow}>
              {(options?.distancePresetsKm ?? [2, 5, 10, 20, 50]).map((km) => (
                <TouchableOpacity
                  key={km}
                  style={[s.chip, radiusKm === km && s.chipActive]}
                  onPress={() => setRadiusKm(km)}
                >
                  <Text style={[s.chipText, radiusKm === km && s.chipTextActive]}>{km} km</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {preference === 'SERVICES' && (
          <View style={s.section}>
            <Text style={s.prompt}>What type of healthcare service do you need?</Text>
            <TextInput value={city} onChangeText={setCity} placeholder="City (optional)" placeholderTextColor={mColors.muted} style={s.input} />
            <View style={s.chipRow}>
              {(options?.services ?? []).slice(0, 12).map((srv) => {
                const active = selectedServices.includes(srv);
                return (
                  <TouchableOpacity
                    key={srv}
                    style={[s.chip, active && s.chipActive]}
                    onPress={() =>
                      setSelectedServices((prev) =>
                        active ? prev.filter((x) => x !== srv) : [...prev, srv],
                      )
                    }
                  >
                    <Text style={[s.chipText, active && s.chipTextActive]}>{srv}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {preference === 'SPECIALITY' && (
          <View style={s.section}>
            <Text style={s.prompt}>Which medical speciality do you need?</Text>
            <TextInput value={specSearch} onChangeText={setSpecSearch} placeholder="Search specialities..." placeholderTextColor={mColors.muted} style={s.input} />
            <View style={s.chipRow}>
              {filteredSpecs.slice(0, 14).map((sp) => {
                const active = selectedSpeciality === sp;
                return (
                  <TouchableOpacity
                    key={sp}
                    style={[s.chip, active && s.chipActive]}
                    onPress={() => setSelectedSpeciality(sp)}
                  >
                    <Text style={[s.chipText, active && s.chipTextActive]}>{sp}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {error ? <Text style={s.err}>{error}</Text> : null}

        {preference ? (
          <TouchableOpacity
            style={s.cta}
            onPress={() => void runDiscovery()}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={s.ctaText}>Continue</Text>
            )}
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Results */}
      {result && (
        <View style={s.resultsWrap}>
          <View style={s.resHeader}>
            <View style={{ flex: 1 }}>
              <Text style={s.resTitle}>Recommended Doctors & Facilities</Text>
              <Text style={s.resMeta}>
                {result.preference} • {result.counts.doctors} doctors • {result.counts.hospitals} hospitals
              </Text>
            </View>
            <TouchableOpacity style={s.editBtn} onPress={() => setResult(null)}>
              <Text style={s.editBtnText}>Edit</Text>
            </TouchableOpacity>
          </View>

          {result.message ? <Text style={s.infoBox}>{result.message}</Text> : null}

          {mapHospitals.length > 0 && (
            <MobileHospitalMap
              hospitals={mapHospitals.map((h) => ({
                id: h.id,
                name: h.name,
                locality: h.locality,
                city: h.city,
                latitude: h.latitude ?? null,
                longitude: h.longitude ?? null,
                hospitalType: h.hospitalType,
                distanceKm: h.distanceKm ?? null,
                isDemo: h.geolocationMetadata?.source === 'SYNTHETIC_DEMO',
                verified: h.geolocationMetadata?.verified,
              }))}
              height={210}
              onSelect={(id) => router.push(`/hospitals/${id}` as never)}
            />
          )}

          {result.doctors.map((d) => {
            const isSaved = savedIds.has(d.id);
            return (
              <View key={d.id} style={s.itemCard}>
                <View style={s.itemTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.itemTitle}>{d.fullName}</Text>
                    <Text style={s.itemSpec}>{d.specialty}</Text>
                  </View>
                  <TouchableOpacity onPress={() => onToggleSave('DOCTOR', d.id)}>
                    <Ionicons
                      name={isSaved ? 'heart' : 'heart-outline'}
                      size={20}
                      color={isSaved ? mColors.pink : mColors.muted}
                    />
                  </TouchableOpacity>
                </View>
                <Text style={s.itemMeta}>
                  {d.city} • Fee: {formatINR(d.consultationFee)}
                  {d.distanceKm !== null ? ` • ${d.distanceKm} km` : ''}
                </Text>
                {d.primaryHospital && (
                  <TouchableOpacity onPress={() => router.push(`/hospitals/${d.primaryHospital!.id}` as never)}>
                    <Text style={s.hospLink}>Hospital: {d.primaryHospital.name} →</Text>
                  </TouchableOpacity>
                )}
                <View style={{ marginTop: 6 }}>
                  <ProvenancePill status={d.provenance?.verificationStatus} />
                </View>
              </View>
            );
          })}

          {result.hospitals.map((h) => (
            <TouchableOpacity
              key={h.id}
              style={s.itemCard}
              onPress={() => router.push(`/hospitals/${h.id}` as never)}
            >
              <Text style={s.itemTitle}>{h.name}</Text>
              <Text style={s.itemMeta}>
                {h.hospitalType.replace(/_/g, ' ')} • {h.city} • {h.associatedDoctorCount} doctor(s)
                {h.distanceKm !== null ? ` • ${h.distanceKm} km` : ''}
              </Text>
              <View style={{ marginTop: 6 }}>
                <ProvenancePill status={h.provenance?.verificationStatus} />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 14,
  },
  heading: { fontSize: 16, fontWeight: '800', color: mColors.ink },
  sub: { fontSize: 12, color: mColors.secondary, marginTop: 3, marginBottom: 12 },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: mColors.border,
    backgroundColor: '#F8FBFA',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dropdownLabel: { fontSize: 13.5, fontWeight: '700', color: mColors.ink },
  dropdownDesc: { fontSize: 11, color: mColors.secondary },
  menu: {
    marginTop: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: mColors.border,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F6',
  },
  menuItemActive: { backgroundColor: '#EFFAF6' },
  menuTitle: { fontSize: 13, fontWeight: '700', color: mColors.ink },
  menuDesc: { fontSize: 11, color: mColors.secondary },
  section: { marginTop: 12, gap: 8 },
  prompt: { fontSize: 13, fontWeight: '700', color: mColors.ink },
  note: { fontSize: 11, color: mColors.secondary },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: mColors.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: mColors.ink,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mColors.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: mColors.emerald, borderColor: mColors.emerald },
  chipText: { fontSize: 11.5, fontWeight: '600', color: mColors.ink },
  chipTextActive: { color: '#FFFFFF' },
  err: { fontSize: 12, color: '#DC2626', marginTop: 8 },
  cta: {
    marginTop: 12,
    backgroundColor: mColors.emerald,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  ctaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  resultsWrap: { marginTop: 12, gap: 10 },
  resHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFFAF6',
    borderRadius: 14,
    padding: 12,
  },
  resTitle: { fontSize: 14, fontWeight: '800', color: mColors.ink },
  resMeta: { fontSize: 11.5, color: mColors.secondary, marginTop: 2 },
  editBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: mColors.border,
  },
  editBtnText: { fontSize: 12, fontWeight: '700', color: mColors.emerald },
  infoBox: {
    backgroundColor: '#F1F7FF',
    borderRadius: 12,
    padding: 10,
    fontSize: 11.5,
    color: '#2B5D93',
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 12,
  },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '800', color: mColors.ink },
  itemSpec: { fontSize: 12, fontWeight: '700', color: mColors.emerald, marginTop: 1 },
  itemMeta: { fontSize: 12, color: mColors.secondary, marginTop: 3 },
  hospLink: { fontSize: 12, fontWeight: '700', color: '#087B70', marginTop: 4 },
});
