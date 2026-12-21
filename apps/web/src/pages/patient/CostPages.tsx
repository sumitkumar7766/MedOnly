import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calculator, GitCompare, TestTubes } from 'lucide-react';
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
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  ProgressBar,
  ProvenanceBadge,
  Select,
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
      setError('Select a treatment or procedure first.');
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
        eyebrow="Cost Intelligence"
        title="Treatment Cost Estimator"
        subtitle="Step-by-step rule-based estimation grounded solely in active pricing records."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <form onSubmit={handleEstimate} className="space-y-4">
            {error && <ErrorState message={error} />}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B3A]">Treatment / Procedure</label>
              <select
                value={treatmentId}
                onChange={(e) => setTreatmentId(e.target.value)}
                className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm"
                required
              >
                <option value="">Select a procedure...</option>
                {(treatments.data?.items ?? []).map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B3A]">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-2xl border border-[#172B3A]/10 px-3 py-2.5 text-sm"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#172B3A]">Room Category</label>
              <select
                value={roomCategory}
                onChange={(e) => setRoomCategory(e.target.value as RoomCategory)}
                className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm"
              >
                {ROOM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Calculate Estimate
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7">
          <h2 className="text-base font-bold text-[#172B3A]">Estimated Range</h2>
          {!result ? (
            <div className="mt-4 flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD7DB] bg-[#F8FBFA]/70 p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DDF8EE] text-[#087B70]">
                <Calculator className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-[#172B3A]">Ready to calculate your estimate</p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#667780]">
                Choose a treatment, city, and room category on the left to view available itemized pricing ranges.
              </p>
            </div>
          ) : !result.available ? (
            <div className="mt-4">
              <EmptyState
                icon={<Calculator className="h-5 w-5" />}
                title="Estimate unavailable"
                description={result.reason || 'No active records exist for these parameters.'}
              />
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              <div className="rounded-2xl border border-[#C8E7E5] bg-[#EFFAF6] p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <ProvenanceBadge status={result.sourceInformation[0]?.verificationStatus} />
                  <Badge tone="teal">{result.scope.replace(/_/g, ' ')}</Badge>
                </div>
                <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#172B3A] tabular-nums">
                  {formatINR(result.minimumCost)} – {formatINR(result.maximumCost)}
                </p>
                <p className="mt-1 text-xs text-[#667780]">
                  {result.treatmentName} • {result.city} • {result.roomCategory.replace(/_/g, ' ')}
                </p>
              </div>
              <div className="space-y-2 border-t border-[#E4EBED] pt-3 text-xs">
                {result.costComponents.map((c) => (
                  <div key={c.name} className="flex justify-between">
                    <span className="text-[#667780]">{c.label}</span>
                    <span className="font-semibold text-[#172B3A] tabular-nums">
                      {formatINR(c.minimumAmount)} – {formatINR(c.maximumAmount)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-[#667780]">{result.disclaimer}</p>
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
      setError('Select a treatment and at least 2 hospitals to compare.');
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
        eyebrow="Cost Intelligence"
        title="Compare Hospitals"
        subtitle="Side-by-side comparison strictly matching procedure and room category."
      />
      <Card className="mb-6 space-y-4">
        {error && <ErrorState message={error} />}
        <select
          value={treatmentId}
          onChange={(e) => setTreatmentId(e.target.value)}
          className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm sm:max-w-md"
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
                  ? 'border-[#0AA58F] bg-[#DDF8EE] text-[#087B70]'
                  : 'border-[#E4EBED] bg-white text-[#667780]'
              }`}
            >
              {h.name}
            </button>
          ))}
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-[#61727C]">Select 2â€“4 Hospitals</p>
          <div className="flex flex-wrap gap-2">
            {(hospitals.data?.items ?? []).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => toggle(h.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedIds.includes(h.id)
                    ? 'border-[#087F8C] bg-[#E7F5F4] text-[#075E66]'
                    : 'border-[#E4EBED] bg-white text-[#61727C] hover:bg-[#F1F6F6]'
                }`}
              >
                {h.name}
              </button>
            ))}
          </div>
        </div>
        <Button onClick={compare}>
          <GitCompare className="h-4 w-4" /> Compare Selected
        </Button>
      </Card>

      {data && (
        <div className="space-y-4">
          {data.potentialSavingsRange && (
            <Card className="bg-[#DDF8EE]/60 text-sm">
              <p className="font-semibold text-[#087B70]">
                Estimated difference: {formatINR(data.potentialSavingsRange.minDiff)} Ã¢â‚¬â€œ {formatINR(data.potentialSavingsRange.maxDiff)}
              </p>
              <p className="mt-1 text-xs text-[#667780]">{data.potentialSavingsRange.note}</p>
            </Card>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {data.comparisons.map((c) => (
              <Card key={c.hospitalId}>
                <h3 className="font-semibold text-[#172B3A]">{c.hospitalName}</h3>
                <p className="mt-1 text-lg font-bold text-[#0AA58F]">
                  {c.available ? `${formatINR(c.minimumCost)} Ã¢â‚¬â€œ ${formatINR(c.maximumCost)}` : 'No pricing record'}
                </p>
                <p className="text-xs text-[#61727C]">{c.city} â€¢ {c.roomCategory.replace(/_/g, ' ')}</p>
                {c.incompleteDataWarning && (
                  <p className="mt-1 text-xs text-[#9A6012]">{c.incompleteDataWarning}</p>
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
      <PageHeader
        eyebrow="Cost Intelligence"
        title="Diagnostic Cost Explorer"
        subtitle="Compare diagnostic test ranges with transparent source status."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {(costsQuery.data?.items ?? []).map((r) => (
          <Card key={r._id} hoverable>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-[#172B3A]">{r.diagnosticTestId?.name || 'Diagnostic Test'}</h3>
                <p className="text-xs text-[#667780]">{r.providerName} Ã¢â‚¬Â¢ {r.city}</p>
              </div>
              <ProvenanceBadge status={r.pricingType} />
            </div>
            <p className="mt-3 text-lg font-bold text-[#0AA58F]">
              {formatINR(r.minimumPrice)} Ã¢â‚¬â€œ {formatINR(r.maximumPrice)}
            </p>
          </Card>
        ))}
      </div>
      {(testsQuery.data?.items ?? []).length === 0 && (
        <EmptyState
          icon={<TestTubes className="h-5 w-5" />}
          title="No diagnostic catalog records"
          description="Add records in Admin or run seed:catalog to populate illustrative demo entries."
        />
      )}
    </PatientLayout>
  );
}
