import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, MapPin, Search } from 'lucide-react';
import type { DoctorSummary, HospitalSummary, SavedItemSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  ProvenanceBadge,
  formatINR,
} from '../../components/ui';

export function HospitalsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [specialty, setSpecialty] = useState('');

  const query = useQuery({
    queryKey: ['hospitals', q, city, specialty],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (city) params.set('city', city);
      if (specialty) params.set('specialty', specialty);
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

  return (
    <PatientLayout>
      <PageHeader
        title="Hospital Discovery"
        subtitle="Browse hospitals with explicit source and verification status."
      />
      <Card className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-[#94A3B8]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search hospital name..."
            className="w-full rounded-lg border border-[#E2E8F0] py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City (e.g., Indore)"
          className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
        />
        <input
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          placeholder="Specialty (e.g., Cardiology)"
          className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
        />
      </Card>

      {query.isLoading && <LoadingState label="Loading hospitals..." />}
      {query.isError && <ErrorState message="Unable to load hospitals." />}
      {!query.isLoading && !query.isError && (query.data?.items ?? []).length === 0 && (
        <EmptyState
          title="No matching hospitals found"
          description="No records match your filters. MedOnly never fabricates live hospital listings when directory records are absent."
        />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {(query.data?.items ?? []).map((h) => (
          <Card key={h.id} className="flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-semibold text-[#172B35]">{h.name}</h3>
                <ProvenanceBadge status={h.provenance?.verificationStatus} />
              </div>
              <p className="mt-1 flex items-center gap-1 text-xs text-[#64748B]">
                <MapPin className="h-3.5 w-3.5" />
                {h.address} ({h.city}, {h.state})
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="teal">{h.hospitalType.replace(/_/g, ' ')}</Badge>
                {h.emergencyAvailable && <Badge tone="danger">Emergency</Badge>}
                {h.specialties.slice(0, 4).map((s) => (
                  <Badge key={s}>{s}</Badge>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
              <span className="text-xs text-[#64748B]">Source: {h.provenance?.sourceName}</span>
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
          </Card>
        ))}
      </div>
    </PatientLayout>
  );
}

export function DoctorsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [specialty, setSpecialty] = useState('');

  const query = useQuery({
    queryKey: ['doctors', q, specialty],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (specialty) params.set('specialty', specialty);
      return apiRequest<{ items: DoctorSummary[] }>(`/doctors?${params.toString()}`);
    },
  });

  const saveMutation = useMutation({
    mutationFn: (itemId: string) =>
      apiRequest('/users/me/saved-items', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'DOCTOR', itemId }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-items'] }),
  });

  return (
    <PatientLayout>
      <PageHeader title="Doctor Discovery" subtitle="Search doctors by specialty, name, or city." />
      <Card className="mb-5 grid gap-3 sm:grid-cols-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search doctor name or city..."
          className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
        />
        <input
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          placeholder="Specialty (e.g., Neurologist)"
          className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
        />
      </Card>
      {query.isLoading && <LoadingState label="Loading doctors..." />}
      {!query.isLoading && (query.data?.items ?? []).length === 0 && (
        <EmptyState
          title="No doctors found"
          description="Try broadening your search criteria."
        />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {(query.data?.items ?? []).map((d) => (
          <Card key={d.id} className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#172B35]">{d.fullName}</h3>
                <p className="text-xs font-medium text-[#0D9488]">{d.specialty}</p>
              </div>
              <ProvenanceBadge status={d.provenance?.verificationStatus} />
            </div>
            <p className="text-xs text-[#64748B]">
              {d.qualifications.join(', ') || 'Qualifications not provided'} • {d.city}, {d.state}
            </p>
            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs">
              <span className="text-[#64748B]">Fee: {formatINR(d.consultationFee)}</span>
              <Button variant="outline" size="sm" onClick={() => saveMutation.mutate(d.id)}>
                <Bookmark className="h-3.5 w-3.5" /> Save
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </PatientLayout>
  );
}
