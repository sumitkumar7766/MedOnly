import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  CostEstimateResult,
  DiagnosticTestSummary,
  HospitalCostComparisonItem,
  HospitalSummary,
  RoomCategory,
  TreatmentSummary,
} from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  ProvenanceBadge,
  formatINR,
} from '../../components/ui';

const ROOM_OPTIONS: Array<{ value: RoomCategory; label: string }> = [
  { value: 'GENERAL_WARD', label: 'General Ward' },
  { value: 'SHARED_ROOM', label: 'Shared Room' },
  { value: 'PRIVATE_ROOM', label: 'Private Room' },
  { value: 'DELUXE_ROOM', label: 'Deluxe Room' },
  { value: 'ICU', label: 'ICU' },
];

export function CostEstimatorPage() {
  const treatments = useQuery({
    queryKey: ['treatments'],
    queryFn: () => apiRequest<{ items: TreatmentSummary[] }>('/treatments'),
  });
  const [treatmentId, setTreatmentId] = useState('');
  const [city, setCity] = useState('Indore');
  const [roomCategory, setRoomCategory] = useState<RoomCategory>('PRIVATE_ROOM');
  const [result, setResult] = useState<CostEstimateResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEstimate = async (e: FormEvent) => {
    e.preventDefault();
    if (!treatmentId) {
      setError('Select a treatment.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<CostEstimateResult>('/cost-estimator/estimate', {
        method: 'POST',
        body: JSON.stringify({ treatmentId, city, roomCategory }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cost estimation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PatientLayout>
      <PageHeader
        title="Treatment Cost Estimator"
        subtitle="Rule-based cost estimates derived solely from active database records."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <form onSubmit={handleEstimate} className="space-y-4">
            {error && <ErrorState message={error} />}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#141B16]">Treatment / Procedure</label>
              <select
                value={treatmentId}
                onChange={(e) => setTreatmentId(e.target.value)}
                className="w-full rounded-2xl border border-[#DCE4DA] bg-white px-3 py-2.5 text-sm"
                required
              >
                <option value="">Select a procedure...</option>
                {(treatments.data?.items ?? []).map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#141B16]">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-2xl border border-[#DCE4DA] px-3 py-2.5 text-sm"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#141B16]">Room Category</label>
              <select
                value={roomCategory}
                onChange={(e) => setRoomCategory(e.target.value as RoomCategory)}
                className="w-full rounded-2xl border border-[#DCE4DA] bg-white px-3 py-2.5 text-sm"
              >
                {ROOM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <Button type="submit" loading={loading}>Calculate Estimate</Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-[#141B16]">Estimated Range</h2>
          {!result ? (
            <p className="mt-3 text-sm text-[#5F6B62]">Choose a treatment and room category to view available pricing ranges.</p>
          ) : !result.available ? (
            <EmptyState title="Estimate unavailable" description={result.reason || 'No records found.'} />
          ) : (
            <div className="mt-3 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <ProvenanceBadge status={result.sourceInformation[0]?.verificationStatus} />
                <Badge tone="teal">{result.scope.replace(/_/g, ' ')}</Badge>
              </div>
              <p className="text-2xl font-bold text-[#141B16]">
                {formatINR(result.minimumCost)} â€“ {formatINR(result.maximumCost)}
              </p>
              <div className="space-y-2 border-t border-[#DCE4DA] pt-3 text-xs">
                {result.costComponents.map((c) => (
                  <div key={c.name} className="flex justify-between">
                    <span className="text-[#5F6B62]">{c.label}</span>
                    <span className="font-medium text-[#141B16]">
                      {formatINR(c.minimumAmount)} â€“ {formatINR(c.maximumAmount)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#5F6B62]">{result.disclaimer}</p>
            </div>
          )}
        </Card>
      </div>
    </PatientLayout>
  );
}

export function CompareHospitalsPage() {
  const treatments = useQuery({
    queryKey: ['treatments'],
    queryFn: () => apiRequest<{ items: TreatmentSummary[] }>('/treatments'),
  });
  const hospitals = useQuery({
    queryKey: ['hospitals-all'],
    queryFn: () => apiRequest<{ items: HospitalSummary[] }>('/hospitals'),
  });
  const [treatmentId, setTreatmentId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [data, setData] = useState<{
    comparisons: HospitalCostComparisonItem[];
    potentialSavingsRange: { minDiff: number; maxDiff: number; note: string } | null;
    disclaimer: string;
  } | null>(null);
  const [error, setError] = useState('');

  const toggle = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );

  const compare = async () => {
    setError('');
    if (!treatmentId || selectedIds.length < 2) {
      setError('Select a treatment and at least 2 hospitals.');
      return;
    }
    try {
      const res = await apiRequest<{
        comparisons: HospitalCostComparisonItem[];
        potentialSavingsRange: { minDiff: number; maxDiff: number; note: string } | null;
        disclaimer: string;
      }>('/cost-estimator/compare', {
        method: 'POST',
        body: JSON.stringify({
          treatmentId,
          city: 'Indore',
          roomCategory: 'PRIVATE_ROOM',
          hospitalIds: selectedIds,
        }),
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed.');
    }
  };

  return (
    <PatientLayout>
      <PageHeader
        title="Hospital Cost Comparison"
        subtitle="Compare hospitals strictly on matching treatment and room category."
      />
      <Card className="mb-5 space-y-4">
        {error && <ErrorState message={error} />}
        <select
          value={treatmentId}
          onChange={(e) => setTreatmentId(e.target.value)}
          className="w-full rounded-2xl border border-[#DCE4DA] bg-white px-3 py-2.5 text-sm sm:max-w-md"
        >
          <option value="">Select treatment...</option>
          {(treatments.data?.items ?? []).map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          {(hospitals.data?.items ?? []).map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => toggle(h.id)}
              className={`rounded-2xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                selectedIds.includes(h.id)
                  ? 'border-[#6E8967] bg-[#DCE6D9] text-[#556E4F]'
                  : 'border-[#DCE4DA] bg-white text-[#5F6B62]'
              }`}
            >
              {h.name}
            </button>
          ))}
        </div>
        <Button onClick={compare}>Compare Selected Hospitals</Button>
      </Card>

      {data && (
        <div className="space-y-4">
          {data.potentialSavingsRange && (
            <Card className="bg-[#DCE6D9]/60 text-sm">
              <p className="font-semibold text-[#556E4F]">
                Estimated difference: {formatINR(data.potentialSavingsRange.minDiff)} â€“ {formatINR(data.potentialSavingsRange.maxDiff)}
              </p>
              <p className="mt-1 text-xs text-[#5F6B62]">{data.potentialSavingsRange.note}</p>
            </Card>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {data.comparisons.map((c) => (
              <Card key={c.hospitalId}>
                <h3 className="font-semibold text-[#141B16]">{c.hospitalName}</h3>
                <p className="mt-1 text-lg font-bold text-[#6E8967]">
                  {c.available ? `${formatINR(c.minimumCost)} â€“ ${formatINR(c.maximumCost)}` : 'No pricing record'}
                </p>
                {c.incompleteDataWarning && (
                  <p className="mt-1 text-xs text-[#8F5B10]">{c.incompleteDataWarning}</p>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}
    </PatientLayout>
  );
}

export function DiagnosticsPage() {
  const testsQuery = useQuery({
    queryKey: ['diagnostics'],
    queryFn: () => apiRequest<{ items: DiagnosticTestSummary[] }>('/diagnostics'),
  });
  const costsQuery = useQuery({
    queryKey: ['diagnostic-costs'],
    queryFn: () =>
      apiRequest<{
        items: Array<{
          _id: string;
          providerName: string;
          city: string;
          minimumPrice: number;
          maximumPrice: number;
          pricingType: string;
          diagnosticTestId?: { name: string; category: string };
        }>;
      }>('/diagnostics/costs'),
  });

  return (
    <PatientLayout>
      <PageHeader title="Diagnostic Cost Explorer" subtitle="Search diagnostic tests and sourced price ranges." />
      <div className="grid gap-4 md:grid-cols-2">
        {(costsQuery.data?.items ?? []).map((r) => (
          <Card key={r._id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-[#141B16]">{r.diagnosticTestId?.name || 'Diagnostic Test'}</h3>
                <p className="text-xs text-[#5F6B62]">{r.providerName} â€¢ {r.city}</p>
              </div>
              <ProvenanceBadge status={r.pricingType} />
            </div>
            <p className="mt-3 text-lg font-bold text-[#6E8967]">
              {formatINR(r.minimumPrice)} â€“ {formatINR(r.maximumPrice)}
            </p>
          </Card>
        ))}
      </div>
      {(testsQuery.data?.items ?? []).length === 0 && (
        <EmptyState title="No diagnostic catalog records" description="Add records via Admin or run seed:catalog for demo entries." />
      )}
    </PatientLayout>
  );
}
