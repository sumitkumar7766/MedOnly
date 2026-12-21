import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Building2,
  ChevronDown,
  Crosshair,
  Edit3,
  HeartPulse,
  MapPin,
  Navigation,
  Phone,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import type {
  DoctorDiscoveryDoctorItem,
  DoctorDiscoveryHospitalItem,
  DoctorDiscoveryOptions,
  DoctorDiscoveryPreference,
  DoctorDiscoveryResult,
  DoctorSummary,
} from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { HospitalMap, type MapHospitalMarker } from '../map/HospitalMap';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  GlassCard,
  LoadingState,
  ProvenanceBadge,
  formatINR,
} from '../ui';

interface Props {
  savedIds: Set<string>;
  onSaveDoctor: (doctorId: string) => void;
  onViewDoctor: (doctor: DoctorSummary) => void;
  onResultsActive?: (active: boolean) => void;
}

const PREF_META: Array<{
  value: DoctorDiscoveryPreference;
  labelKey: string;
  descKey: string;
  icon: typeof MapPin;
}> = [
  { value: 'LOCATION', labelKey: 'doctors.prefLocation', descKey: 'doctors.prefLocationDesc', icon: MapPin },
  { value: 'DISTANCE', labelKey: 'doctors.prefDistance', descKey: 'doctors.prefDistanceDesc', icon: Navigation },
  { value: 'SERVICES', labelKey: 'doctors.prefServices', descKey: 'doctors.prefServicesDesc', icon: HeartPulse },
  { value: 'SPECIALITY', labelKey: 'doctors.prefSpeciality', descKey: 'doctors.prefSpecialityDesc', icon: Stethoscope },
];

function toMarker(h: DoctorDiscoveryHospitalItem): MapHospitalMarker {
  return {
    id: h.id,
    name: h.name,
    hospitalType: h.hospitalType,
    locality: h.locality,
    city: h.city,
    address: h.address,
    latitude: h.latitude ?? null,
    longitude: h.longitude ?? null,
    distanceKm: h.distanceKm ?? null,
    specialties: h.specialties ?? [],
    geolocationMetadata: h.geolocationMetadata ?? null,
  };
}

export function DoctorPreferenceDiscovery({
  savedIds,
  onSaveDoctor,
  onViewDoctor,
  onResultsActive,
}: Props) {
  const { t } = useTranslation();

  // Initially NO preference is selected (requirement #1)
  const [preference, setPreference] = useState<DoctorDiscoveryPreference | ''>('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Dynamic filters
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('Madhya Pradesh');
  const [city, setCity] = useState('Bhopal');
  const [locality, setLocality] = useState('');
  const [pincode, setPincode] = useState('');

  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [customRadius, setCustomRadius] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);

  const [specialitySearch, setSpecialitySearch] = useState('');
  const [selectedSpeciality, setSelectedSpeciality] = useState('');

  const [result, setResult] = useState<DoctorDiscoveryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeMapHospitalId, setActiveMapHospitalId] = useState<string | null>(null);

  const optionsQuery = useQuery({
    queryKey: ['doctor-discovery-options'],
    queryFn: () => apiRequest<DoctorDiscoveryOptions>('/doctors/discovery/options'),
    staleTime: 60_000,
  });

  const options = optionsQuery.data;

  const filteredServices = useMemo(() => {
    const list = options?.services ?? [];
    if (!serviceSearch.trim()) return list;
    const rx = serviceSearch.trim().toLowerCase();
    return list.filter((s) => s.toLowerCase().includes(rx));
  }, [options?.services, serviceSearch]);

  const filteredSpecialities = useMemo(() => {
    const list = options?.specialities ?? [];
    if (!specialitySearch.trim()) return list;
    const rx = specialitySearch.trim().toLowerCase();
    return list.filter((s) => s.toLowerCase().includes(rx));
  }, [options?.specialities, specialitySearch]);

  const requestGps = () => {
    setGeoMsg(null);
    if (!navigator.geolocation) {
      setGeoMsg(t('doctors.locationDenied'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setGeoMsg('Current GPS location captured (used only for this search).');
      },
      () => {
        setGeoMsg(t('doctors.locationDenied'));
      },
    );
  };

  const handleSearch = async () => {
    if (!preference) {
      setError('Select one discovery preference first.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const filters: Record<string, unknown> = {};
      if (preference === 'LOCATION') {
        if (country.trim()) filters.country = country.trim();
        if (stateName.trim()) filters.state = stateName.trim();
        if (city.trim()) filters.city = city.trim();
        if (locality.trim()) filters.locality = locality.trim();
        if (pincode.trim()) filters.pincode = pincode.trim();
      } else if (preference === 'DISTANCE') {
        const effectiveRadius = customRadius.trim() ? Number(customRadius) : radiusKm;
        if (!Number.isFinite(effectiveRadius) || effectiveRadius <= 0) {
          setError('Enter a valid positive distance in km.');
          setLoading(false);
          return;
        }
        filters.radiusKm = effectiveRadius;
        if (coords) {
          filters.latitude = coords.latitude;
          filters.longitude = coords.longitude;
        } else if (city.trim()) {
          filters.city = city.trim();
        } else {
          setError('Allow GPS access or enter a city manually.');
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
        if (!selectedSpeciality.trim()) {
          setError('Select a medical speciality.');
          setLoading(false);
          return;
        }
        filters.speciality = selectedSpeciality.trim();
        if (city.trim()) filters.city = city.trim();
      }

      const data = await apiRequest<DoctorDiscoveryResult>('/doctors/discovery/search', {
        method: 'POST',
        body: JSON.stringify({ preference, filters, page: 1, limit: 20 }),
      });
      setResult(data);
      onResultsActive?.(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discovery search failed.');
    } finally {
      setLoading(false);
    }
  };

  const resetDiscovery = () => {
    setResult(null);
    setError('');
    onResultsActive?.(false);
  };

  const selectedMeta = PREF_META.find((p) => p.value === preference);
  const SelectedIcon = selectedMeta?.icon;
  const mapMarkers = (result?.hospitals ?? []).filter((h) => h.hasValidCoordinates).map(toMarker);

  return (
    <div className="mb-8 space-y-5">
      {/* Initial Preference Selector Card */}
      <GlassCard className="p-5">
        <div className="mb-4">
          <h2 className="text-lg font-extrabold text-[#172B3A]">
            {t('doctors.discoveryHeading')}
          </h2>
          <p className="mt-1 text-xs text-[#667780]">{t('doctors.discoverySubtitle')}</p>
        </div>

        {/* Custom Accessible Dropdown with Icons & Descriptions */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen((o) => !o)}
            aria-expanded={dropdownOpen}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#172B3A]/15 bg-white px-4 py-3 text-left transition hover:border-[#0AA58F] cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              {SelectedIcon ? (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DDF8EE] text-[#087B70]">
                  <SelectedIcon className="h-4 w-4" />
                </div>
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F6F6] text-[#667780]">
                  <Search className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0">
                <p className={`text-sm font-bold ${selectedMeta ? 'text-[#172B3A]' : 'text-[#89969D]'}`}>
                  {selectedMeta ? t(selectedMeta.labelKey) : t('doctors.selectPreference')}
                </p>
                {selectedMeta && (
                  <p className="truncate text-xs text-[#667780]">{t(selectedMeta.descKey)}</p>
                )}
              </div>
            </div>
            <ChevronDown className={`h-4 w-4 shrink-0 text-[#667780] transition ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {dropdownOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl border border-[#172B3A]/10 bg-white p-2 shadow-xl">
              {PREF_META.map((opt) => {
                const Icon = opt.icon;
                const active = preference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setPreference(opt.value);
                      setDropdownOpen(false);
                      setError('');
                      setResult(null);
                      onResultsActive?.(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition cursor-pointer ${
                      active ? 'bg-[#EFFAF6]' : 'hover:bg-[#F8FBFA]'
                    }`}
                  >
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-[#0AA58F] text-white' : 'bg-[#DDF8EE] text-[#087B70]'}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#172B3A]">{t(opt.labelKey)}</p>
                      <p className="text-xs text-[#667780]">{t(opt.descKey)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Dynamic Inputs for Selected Preference ONLY */}
        {preference && (
          <div className="mt-5 space-y-4 border-t border-[#E4EBED] pt-4">
            {preference === 'LOCATION' && (
              <div className="space-y-3">
                <p className="text-sm font-bold text-[#172B3A]">{t('doctors.promptLocation')}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm" />
                  <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm" />
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City (e.g., Bhopal)" className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm" />
                  <input value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Locality (optional, e.g., MP Nagar)" className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm" />
                  <input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="PIN code (optional)" className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={requestGps}>
                    <Crosshair className="h-3.5 w-3.5" /> {t('doctors.useCurrentLocation')}
                  </Button>
                  {geoMsg && <span className="text-xs text-[#087B70]">{geoMsg}</span>}
                </div>
              </div>
            )}

            {preference === 'DISTANCE' && (
              <div className="space-y-3">
                <p className="text-sm font-bold text-[#172B3A]">{t('doctors.promptDistance')}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="secondary" onClick={requestGps}>
                    <Crosshair className="h-3.5 w-3.5" /> {t('doctors.useCurrentLocation')}
                  </Button>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Manual city fallback (if GPS denied)"
                    className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs sm:w-64"
                  />
                </div>
                {geoMsg && <p className="text-xs text-[#087B70]">{geoMsg}</p>}
                <div className="flex flex-wrap gap-2">
                  {(options?.distancePresetsKm ?? [2, 5, 10, 20, 50]).map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => {
                        setRadiusKm(km);
                        setCustomRadius('');
                      }}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        !customRadius && radiusKm === km
                          ? 'border-[#0AA58F] bg-[#0AA58F] text-white'
                          : 'border-[#172B3A]/10 bg-white text-[#182B35]'
                      }`}
                    >
                      Within {km} km
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0.5}
                    max={200}
                    value={customRadius}
                    onChange={(e) => setCustomRadius(e.target.value)}
                    placeholder="Custom km"
                    className="w-28 rounded-full border border-[#172B3A]/10 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            )}

            {preference === 'SERVICES' && (
              <div className="space-y-3">
                <p className="text-sm font-bold text-[#172B3A]">{t('doctors.promptServices')}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                    placeholder="Search services..."
                    className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City (optional, e.g., Bhopal)"
                    className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
                  {filteredServices.map((srv) => {
                    const active = selectedServices.includes(srv);
                    return (
                      <button
                        key={srv}
                        type="button"
                        onClick={() =>
                          setSelectedServices((prev) =>
                            active ? prev.filter((x) => x !== srv) : [...prev, srv],
                          )
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-[#0AA58F] bg-[#DDF8EE] text-[#087B70]'
                            : 'border-[#E4EBED] bg-white text-[#667780]'
                        }`}
                      >
                        {srv}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {preference === 'SPECIALITY' && (
              <div className="space-y-3">
                <p className="text-sm font-bold text-[#172B3A]">{t('doctors.promptSpeciality')}</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    value={specialitySearch}
                    onChange={(e) => setSpecialitySearch(e.target.value)}
                    placeholder="Filter specialities..."
                    className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                  />
                  <select
                    value={selectedSpeciality}
                    onChange={(e) => setSelectedSpeciality(e.target.value)}
                    className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Select speciality...</option>
                    {filteredSpecialities.map((sp) => (
                      <option key={sp} value={sp}>{sp}</option>
                    ))}
                  </select>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City (optional)"
                    className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            {error && <ErrorState message={error} />}

            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void handleSearch()} loading={loading}>
                {t('common.continue')}
              </Button>
              {result && (
                <Button variant="ghost" size="sm" onClick={resetDiscovery}>
                  <X className="h-3.5 w-3.5" /> {t('common.clearFilters')}
                </Button>
              )}
            </div>
          </div>
        )}
      </GlassCard>

      {loading && <LoadingState label="Finding recommended doctors & facilities..." />}

      {/* Recommendation Results */}
      {result && !loading && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0AA58F]/25 bg-[#EFFAF6] px-4 py-3">
            <div>
              <h3 className="text-base font-bold text-[#172B3A]">{t('doctors.recommendedTitle')}</h3>
              <p className="text-xs text-[#667780]">
                Preference: <strong>{result.preference}</strong> • {result.counts.doctors} doctor(s) • {result.counts.hospitals} hospital(s)
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={resetDiscovery}>
              <Edit3 className="h-3.5 w-3.5" /> {t('doctors.editPreference')}
            </Button>
          </div>

          {result.message && <Alert tone="info">{result.message}</Alert>}

          {result.counts.excludedForMissingCoordinates > 0 && (
            <Alert tone="warning">
              {result.counts.excludedForMissingCoordinates} facility(ies) excluded from distance search because verified coordinates are unavailable.
            </Alert>
          )}

          {result.doctors.length === 0 && result.hospitals.length === 0 ? (
            <EmptyState
              icon={<Stethoscope className="h-6 w-6" />}
              title={t('doctors.noResults')}
              description="Try editing your preference, increasing the radius, or switching to manual city search."
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className={`space-y-5 ${mapMarkers.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
                {/* Doctors */}
                {result.doctors.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-[#172B3A]">
                      Doctors ({result.doctors.length})
                    </h4>
                    <div className="grid gap-3 md:grid-cols-2">
                      {result.doctors.map((d: DoctorDiscoveryDoctorItem) => (
                        <GlassCard key={d.id} hoverable className="flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-[#172B3A]">{d.fullName}</p>
                                <p className="text-xs font-semibold text-[#6448BA]">{d.specialty}</p>
                              </div>
                              <ProvenanceBadge status={d.provenance?.verificationStatus} />
                            </div>
                            <p className="mt-1.5 text-xs text-[#667780]">
                              {d.qualifications.join(', ') || 'Qualifications not provided'} • {d.city}
                              {d.distanceKm !== null && ` • ${d.distanceKm} km`}
                            </p>
                            {d.primaryHospital && (
                              <p className="mt-1 flex items-center gap-1 text-[11px] text-[#087B70]">
                                <Building2 className="h-3 w-3 shrink-0" />
                                {d.primaryHospital.name}
                              </p>
                            )}
                            {!d.hasValidCoordinates && (
                              <p className="mt-1 text-[10px] text-[#89969D]">{t('doctors.mapUnavailable')}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4EBED] pt-2.5 text-xs">
                            <span className="font-semibold text-[#172B3A]">Fee: {formatINR(d.consultationFee)}</span>
                            <div className="flex gap-1.5">
                              <Button size="sm" variant="ghost" onClick={() => onViewDoctor(d)}>Profile</Button>
                              {d.primaryHospital && (
                                <Link to={`/hospitals/${d.primaryHospital.id}`}>
                                  <Button size="sm" variant="outline">{t('common.details')}</Button>
                                </Link>
                              )}
                              <Button
                                size="sm"
                                variant={savedIds.has(d.id) ? 'secondary' : 'outline'}
                                disabled={savedIds.has(d.id)}
                                onClick={() => onSaveDoctor(d.id)}
                              >
                                <Bookmark className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </GlassCard>
                      ))}
                    </div>
                  </div>
                )}

                {/* Associated Hospitals & Facilities */}
                {result.hospitals.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-[#172B3A]">
                      Associated Hospitals & Facilities ({result.hospitals.length})
                    </h4>
                    <div className="grid gap-3 md:grid-cols-2">
                      {result.hospitals.map((h) => (
                        <GlassCard
                          key={h.id}
                          hoverable
                          className={`space-y-2 ${activeMapHospitalId === h.id ? 'ring-2 ring-[#0AA58F]' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-[#172B3A]">{h.name}</p>
                              <p className="text-xs text-[#667780]">
                                {h.hospitalType.replace(/_/g, ' ')} • {h.locality ? `${h.locality}, ` : ''}{h.city}
                                {h.distanceKm !== null && ` • ${h.distanceKm} km`}
                              </p>
                            </div>
                            <ProvenanceBadge status={h.provenance?.verificationStatus} />
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <Badge tone="teal">{h.associatedDoctorCount} doctor(s)</Badge>
                            {h.facilities.slice(0, 3).map((f) => (
                              <Badge key={f} tone="neutral">{f}</Badge>
                            ))}
                          </div>
                          {h.phone && (
                            <p className="flex items-center gap-1 text-[11px] text-[#667780]">
                              <Phone className="h-3 w-3" /> {h.phone}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <Link to={`/hospitals/${h.id}`}>
                              <Button size="sm" variant="outline">{t('doctors.viewAssociatedHospital')}</Button>
                            </Link>
                            {h.hasValidCoordinates && (
                              <Button size="sm" variant="ghost" onClick={() => setActiveMapHospitalId(h.id)}>
                                <MapPin className="h-3.5 w-3.5" /> Map
                              </Button>
                            )}
                          </div>
                        </GlassCard>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {mapMarkers.length > 0 && (
                <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
                  <HospitalMap
                    hospitals={mapMarkers}
                    selectedId={activeMapHospitalId}
                    origin={result.referenceLocation}
                    onSelect={(id) => setActiveMapHospitalId(id)}
                    heightClass="h-[460px]"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
