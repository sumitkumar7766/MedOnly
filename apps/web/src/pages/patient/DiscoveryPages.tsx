import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Building2,
  ExternalLink,
  MapPin,
  Phone,
  Stethoscope,
  X,
} from 'lucide-react';
import type { DoctorSummary, HospitalSummary, SavedItemSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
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

export function HospitalsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [hospitalType, setHospitalType] = useState('');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [selected, setSelected] = useState<HospitalSummary | null>(null);

  const query = useQuery({
    queryKey: ['hospitals', q, city, specialty, hospitalType, emergencyOnly],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (city) params.set('city', city);
      if (specialty) params.set('specialty', specialty);
      if (hospitalType) params.set('type', hospitalType);
      if (emergencyOnly) params.set('emergency', 'true');
      return apiRequest<{ items: HospitalSummary[] }>(`/hospitals?${params.toString()}`);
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

  const clearFilters = () => {
    setQ('');
    setCity('');
    setSpecialty('');
    setHospitalType('');
    setEmergencyOnly(false);
  };

  return (
    <PatientLayout>
      <PageHeader
        eyebrow="Provider Discovery"
        title="Find Hospitals"
        subtitle="Browse real MedOnly hospital listings with explicit source and verification status."
        action={
          <Link to="/patient/compare">
            <Button variant="secondary" size="sm">Compare Costs</Button>
          </Link>
        }
      />

      <GlassFilterPanel className="mb-6 space-y-3">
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
            placeholder="City (e.g., Bhopal)"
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
          </div>
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="h-3.5 w-3.5" /> Clear Filters
          </Button>
        </div>
      </GlassFilterPanel>

      {query.isLoading && <LoadingState label="Loading hospitals..." />}
      {query.isError && <ErrorState message="Unable to load hospitals." />}
      {!query.isLoading && !query.isError && (query.data?.items ?? []).length === 0 && (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No matching hospitals found"
          description="No directory records match your filters. MedOnly never fabricates live hospital listings when records are absent."
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {(query.data?.items ?? []).map((h) => (
          <GlassCard key={h.id} hoverable className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-[#172B3A]">{h.name}</h3>
                <ProvenanceBadge status={h.provenance?.verificationStatus} />
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#667780]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0AA58F]" />
                {h.address} ({h.city}, {h.state})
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
                Source: {h.provenance?.sourceName}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setSelected(h)}>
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
        ))}
      </div>

      <GlassDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Hospital Details'}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <ProvenanceBadge status={selected.provenance?.verificationStatus} />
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
                href={`https://www.google.com/maps/dir/?api=1&destination=${selected.location.coordinates[1]},${selected.location.coordinates[0]}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087B70] hover:underline"
              >
                Open Directions <ExternalLink className="h-3.5 w-3.5" />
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
