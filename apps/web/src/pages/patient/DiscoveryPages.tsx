import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Building2,
  Crosshair,
  ExternalLink,
  GitCompare,
  List,
  Map as MapIcon,
  MapPin,
  Phone,
  Stethoscope,
  X,
} from 'lucide-react';
import type { DoctorSummary, HospitalSummary, SavedItemSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { HospitalMap, type MapHospitalMarker } from '../../components/map/HospitalMap';
import { DoctorPreferenceDiscovery } from '../../components/discovery/DoctorPreferenceDiscovery';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  GlassCard,
  GlassDrawer,
  GlassFilterPanel,
  GlassSearchBar,
  LoadingState,
  PageHeader,
  ProvenanceBadge,
  Select,
  formatINR,
} from '../../components/ui';

type PatientHospitalItem = HospitalSummary & {
  latitude?: number | null;
  longitude?: number | null;
  geolocationMetadata?: { source?: string; verified?: boolean } | null;
};

function toMarker(h: PatientHospitalItem): MapHospitalMarker {
  const coords = h.location?.coordinates;
  return {
    id: h.id,
    name: h.name,
    hospitalType: h.hospitalType,
    locality: h.locality,
    city: h.city,
    address: h.address,
    latitude: typeof h.latitude === 'number' ? h.latitude : coords ? coords[1] : null,
    longitude: typeof h.longitude === 'number' ? h.longitude : coords ? coords[0] : null,
    distanceKm: h.distanceKm ?? null,
    specialties: h.specialties ?? [],
    geolocationMetadata: h.geolocationMetadata ?? null,
  };
}

export function HospitalsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [view, setView] = useState<'split' | 'map' | 'list'>('split');
  const [q, setQ] = useState('');
  const [city, setCity] = useState('Bhopal');
  const [specialty, setSpecialty] = useState('');
  const [hospitalType, setHospitalType] = useState('');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [selected, setSelected] = useState<PatientHospitalItem | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [origin, setOrigin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['hospitals-portal', q, city, specialty, hospitalType, emergencyOnly, origin],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (city) params.set('city', city);
      if (specialty) params.set('specialty', specialty);
      if (hospitalType) params.set('type', hospitalType);
      if (emergencyOnly) params.set('emergency', 'true');
      if (origin) {
        params.set('latitude', String(origin.latitude));
        params.set('longitude', String(origin.longitude));
      }
      const endpoint = origin ? '/hospitals/map' : '/hospitals';
      return apiRequest<{ items: PatientHospitalItem[] }>(`${endpoint}?${params.toString()}`);
    },
  });

  const savedQuery = useQuery({
    queryKey: ['saved-items'],
    queryFn: () => apiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items'),
  });

  const saveMutation = useMutation({
    mutationFn: (itemId: string) =>
      apiRequest('/users/me/saved-items', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'HOSPITAL', itemId }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-items'] }),
  });

  const savedIds = new Set(
    (savedQuery.data?.items ?? []).filter((s) => s.itemType === 'HOSPITAL').map((s) => s.itemId),
  );

  const handleUseMyLocation = () => {
    setGeoMsg(null);
    if (!navigator.geolocation) {
      setGeoMsg('Geolocation is unavailable in this browser. Search Bhopal localities manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setGeoMsg('Sorted by straight-line distance from your current location (not stored).');
      },
      () => {
        setGeoMsg('Location permission denied. Continue browsing Bhopal hospitals manually.');
      },
    );
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );
  };

  const clearFilters = () => {
    setQ('');
    setCity('Bhopal');
    setSpecialty('');
    setHospitalType('');
    setEmergencyOnly(false);
    setOrigin(null);
    setGeoMsg(null);
  };

  const items = query.data?.items ?? [];
  const markers = items.map(toMarker);

  return (
    <PatientLayout>
      <PageHeader
        eyebrow={t('nav.findHospitals')}
        title={t('hospitals.title')}
        subtitle={t('hospitals.subtitle')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#172B3A]/10 bg-white/80 p-1">
              {(['split', 'map', 'list'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    view === mode ? 'bg-[#087B70] text-white' : 'text-[#667780]'
                  }`}
                >
                  {mode === 'map' ? <MapIcon className="h-3.5 w-3.5" /> : mode === 'list' ? <List className="h-3.5 w-3.5" /> : null}
                  {t(`hospitals.${mode}`)}
                </button>
              ))}
            </div>
            <Link to="/patient/compare">
              <Button variant="secondary" size="sm">{t('nav.compareHospitals')}</Button>
            </Link>
          </div>
        }
      />

      <div className="mb-4">
        <Alert tone="warning" title={t('common.demoNotice')}>
          {t('hospitals.straightLineDistance')}
        </Alert>
      </div>

      <GlassFilterPanel className="mb-5 space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <GlassSearchBar
              value={q}
              onChange={setQ}
              placeholder="Search hospital name, locality, or specialty..."
            />
          </div>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (default: Bhopal)"
            className="rounded-full border border-[#172B3A]/10 bg-white/85 px-4 py-2 text-sm text-[#182B35] focus:border-[#0AA58F] focus:outline-none"
          />
          <input
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            placeholder="Specialty (e.g., Orthopedics)"
            className="rounded-full border border-[#172B3A]/10 bg-white/85 px-4 py-2 text-sm text-[#182B35] focus:border-[#0AA58F] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-48">
              <Select
                aria-label="Hospital type"
                value={hospitalType}
                onChange={(e) => setHospitalType(e.target.value)}
              >
                <option value="">All Hospital Types</option>
                <option value="GOVERNMENT">Government</option>
                <option value="PRIVATE">Private</option>
                <option value="TRUST_CHARITABLE">Trust / Charitable</option>
                <option value="CLINIC">Clinic</option>
              </Select>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#172B3A]/10 bg-white/75 px-3.5 py-2 text-xs font-semibold text-[#182B35]">
              <input
                type="checkbox"
                checked={emergencyOnly}
                onChange={(e) => setEmergencyOnly(e.target.checked)}
                className="accent-[#0AA58F]"
              />
              24x7 Emergency
            </label>
            <Button type="button" variant="secondary" size="sm" onClick={handleUseMyLocation}>
              <Crosshair className="h-3.5 w-3.5" /> {t('hospitals.useMyLocation')}
            </Button>
          </div>
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="h-3.5 w-3.5" /> {t('common.clearFilters')}
          </Button>
        </div>
        {geoMsg && <p className="text-xs font-medium text-[#087B70]">{geoMsg}</p>}
      </GlassFilterPanel>

      {compareIds.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0AA58F]/25 bg-[#DDF8EE] px-4 py-3 text-xs">
          <span className="font-semibold text-[#087B70]">
            {compareIds.length} hospital(s) selected for map comparison (max 4)
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setCompareIds([])}>Clear</Button>
            <Button
              size="sm"
              disabled={compareIds.length < 2}
              onClick={() => {
                const params = new URLSearchParams({ ids: compareIds.join(',') });
                if (origin) {
                  params.set('lat', String(origin.latitude));
                  params.set('lng', String(origin.longitude));
                }
                navigate(`/hospitals/compare?${params.toString()}`);
              }}
            >
              <GitCompare className="h-3.5 w-3.5" /> Compare on Map
            </Button>
          </div>
        </div>
      )}

      {query.isLoading && <LoadingState label="Loading hospitals and map..." />}
      {query.isError && <ErrorState message="Unable to load hospitals." />}
      {!query.isLoading && !query.isError && items.length === 0 && (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No matching hospitals found"
          description="No directory records match your filters. MedOnly never fabricates live hospital listings when records are absent."
        />
      )}

      {items.length > 0 && (
        <div className={`grid gap-5 ${view === 'split' ? 'lg:grid-cols-12' : ''}`}>
          {view !== 'list' && (
            <div className={view === 'split' ? 'lg:col-span-6 lg:sticky lg:top-24 lg:self-start' : ''}>
              <HospitalMap
                hospitals={markers}
                selectedId={activeId}
                origin={origin}
                onSelect={(id) => {
                  setActiveId(id);
                  const found = items.find((x) => x.id === id);
                  if (found) setSelected(found);
                }}
                onToggleCompare={toggleCompare}
                compareIds={compareIds}
                heightClass={view === 'map' ? 'h-[600px]' : 'h-[520px]'}
              />
            </div>
          )}

          {view !== 'map' && (
            <div className={`space-y-3 ${view === 'split' ? 'lg:col-span-6' : 'grid gap-4 md:grid-cols-2 space-y-0'}`}>
              {items.map((h) => {
                const isSelected = h.id === activeId;
                const inCompare = compareIds.includes(h.id);
                return (
                  <GlassCard
                    key={h.id}
                    hoverable
                    className={`flex flex-col justify-between gap-4 cursor-pointer ${
                      isSelected ? 'ring-2 ring-[#0AA58F] bg-[#EFFAF6]/85' : ''
                    }`}
                  >
                    <div onClick={() => setActiveId(h.id)}>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-[#172B3A]">{h.name}</h3>
                        <ProvenanceBadge status={h.provenance?.verificationStatus} />
                      </div>
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#667780]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0AA58F]" />
                        {h.address} ({h.city}, {h.state})
                        {typeof h.distanceKm === 'number' && ` • ${h.distanceKm} km`}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Badge tone="info">{h.hospitalType.replace(/_/g, ' ')}</Badge>
                        {h.emergencyAvailable && <Badge tone="danger">Emergency</Badge>}
                        {h.specialties.slice(0, 4).map((s) => (
                          <Badge key={s} tone="teal">{s}</Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#172B3A]/6 pt-3">
                      <span className="text-[11px] text-[#667780]">
                        {h.geolocationMetadata?.source === 'SYNTHETIC_DEMO'
                          ? 'DEMO DATA (Synthetic Coords)'
                          : `Source: ${h.provenance?.sourceName}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button variant="ghost" size="sm" onClick={() => toggleCompare(h.id)}>
                          <GitCompare className="h-3.5 w-3.5" />
                          {inCompare ? 'Added' : 'Compare'}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => { setActiveId(h.id); setSelected(h); }}>
                          Details
                        </Button>
                        <Button
                          variant={savedIds.has(h.id) ? 'secondary' : 'outline'}
                          size="sm"
                          onClick={() => saveMutation.mutate(h.id)}
                          disabled={savedIds.has(h.id)}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          {savedIds.has(h.id) ? 'Saved' : 'Save'}
                        </Button>
                      </div>
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      <GlassDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Hospital Details'}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <ProvenanceBadge status={selected.provenance?.verificationStatus} />
            <HospitalMap
              hospitals={[toMarker(selected)]}
              selectedId={selected.id}
              heightClass="h-[220px]"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Address</p>
              <p className="mt-1 text-[#182B35]">
                {selected.address}, {selected.city}, {selected.state} {selected.pincode || ''}
              </p>
            </div>
            {selected.phone && (
              <div className="flex items-center gap-2 text-[#182B35]">
                <Phone className="h-4 w-4 text-[#0AA58F]" /> {selected.phone}
              </div>
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Specialties</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.specialties.map((s) => (
                  <Badge key={s} tone="teal">{s}</Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Facilities</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.facilities.length > 0 ? (
                  selected.facilities.map((f) => <Badge key={f}>{f}</Badge>)
                ) : (
                  <span className="text-xs text-[#667780]">Not listed</span>
                )}
              </div>
            </div>
            {selected.location?.coordinates && (
              <a
                href={`https://www.openstreetmap.org/directions?to=${selected.location.coordinates[1]}%2C${selected.location.coordinates[0]}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087B70] hover:underline"
              >
                Open Directions (OSM) <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </GlassDrawer>
    </PatientLayout>
  );
}

export function DoctorsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [selected, setSelected] = useState<DoctorSummary | null>(null);

  const query = useQuery({
    queryKey: ['doctors', q, specialty],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (specialty) params.set('specialty', specialty);
      return apiRequest<{ items: DoctorSummary[] }>(`/doctors?${params.toString()}`);
    },
  });

  const savedQuery = useQuery({
    queryKey: ['saved-items'],
    queryFn: () => apiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items'),
  });

  const saveMutation = useMutation({
    mutationFn: (itemId: string) =>
      apiRequest('/users/me/saved-items', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'DOCTOR', itemId }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-items'] }),
  });

  const savedIds = new Set(
    (savedQuery.data?.items ?? []).filter((s) => s.itemType === 'DOCTOR').map((s) => s.itemId),
  );

  return (
    <PatientLayout>
      <PageHeader
        eyebrow="Specialist Directory"
        title="Find Doctors"
        subtitle="Real MedOnly doctor listings with qualifications, affiliations, and source status."
      />

      <DoctorPreferenceDiscovery
        savedIds={savedIds}
        onSaveDoctor={(itemId) => saveMutation.mutate(itemId)}
        onViewDoctor={(doc) => setSelected(doc)}
      />

      <GlassFilterPanel className="mb-6 grid gap-3 sm:grid-cols-2">
        <GlassSearchBar
          value={q}
          onChange={setQ}
          placeholder="Search doctor name or city..."
        />
        <input
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          placeholder="Specialty (e.g., Neurologist, Cardiologist)"
          className="rounded-full border border-[#172B3A]/10 bg-white/85 px-4 py-2 text-sm text-[#182B35] focus:border-[#0AA58F] focus:outline-none"
        />
      </GlassFilterPanel>

      {query.isLoading && <LoadingState label="Loading doctors..." />}
      {!query.isLoading && (query.data?.items ?? []).length === 0 && (
        <EmptyState
          icon={<Stethoscope className="h-6 w-6" />}
          title="No doctors found"
          description="No verified or demo doctor listings match your search. MedOnly never fabricates doctor identities or fees."
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {(query.data?.items ?? []).map((d) => (
          <GlassCard key={d.id} hoverable className="flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#172B3A]">{d.fullName}</h3>
                  <p className="text-xs font-semibold text-[#6448BA]">{d.specialty}</p>
                </div>
                <ProvenanceBadge status={d.provenance?.verificationStatus} />
              </div>
              <p className="mt-2 text-xs text-[#667780]">
                {d.qualifications.join(', ') || 'Qualifications not provided'} • {d.city}, {d.state}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {d.experienceYears != null && <Badge tone="info">{d.experienceYears} yrs exp.</Badge>}
                {d.consultationType.map((t) => (
                  <Badge key={t} tone="teal">{t.replace(/_/g, ' ')}</Badge>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#172B3A]/6 pt-3 text-xs">
              <span className="font-semibold text-[#172B3A]">
                Fee: {formatINR(d.consultationFee)}
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setSelected(d)}>
                  Profile
                </Button>
                <Button
                  variant={savedIds.has(d.id) ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={() => saveMutation.mutate(d.id)}
                  disabled={savedIds.has(d.id)}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {savedIds.has(d.id) ? 'Saved' : 'Save'}
                </Button>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      <GlassDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.fullName || 'Doctor Profile'}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="purple">{selected.specialty}</Badge>
              <ProvenanceBadge status={selected.provenance?.verificationStatus} />
            </div>
            <p className="text-xs text-[#667780]">
              Live doctor availability must be confirmed directly with the clinic or hospital.
            </p>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Qualifications</p>
              <p className="mt-1 text-[#182B35]">
                {selected.qualifications.join(', ') || 'Not listed'}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Location</p>
              <p className="mt-1 text-[#182B35]">
                {selected.city}, {selected.state}
              </p>
            </div>
            {(selected.hospitalNames ?? []).length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Affiliations</p>
                <p className="mt-1 text-[#182B35]">{selected.hospitalNames!.join(', ')}</p>
              </div>
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Consultation Fee</p>
              <p className="mt-1 text-lg font-extrabold text-[#087B70] tabular-nums">
                {formatINR(selected.consultationFee)}
              </p>
            </div>
            {selected.languages.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Languages</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selected.languages.map((l) => <Badge key={l}>{l}</Badge>)}
                </div>
              </div>
            )}
          </div>
        )}
      </GlassDrawer>
    </PatientLayout>
  );
}
