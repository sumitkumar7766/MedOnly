import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Pill, Search } from 'lucide-react';
import type { MedicineComparisonResult, MedicineProductSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ProvenanceBadge,
  formatINR,
} from '../../components/ui';

export function MedicinesPage() {
  const [q, setQ] = useState('');
  const [comparison, setComparison] = useState<MedicineComparisonResult | null>(null);

  const query = useQuery({
    queryKey: ['medicines', q],
    queryFn: () =>
      apiRequest<{ items: MedicineProductSummary[] }>(
        `/medicines/search?q=${encodeURIComponent(q)}`,
      ),
  });

  const compare = async (productId: string) => {
    const res = await apiRequest<MedicineComparisonResult>('/medicines/compare', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    });
    setComparison(res);
  };

  return (
    <PatientLayout>
      <PageHeader
        eyebrow="Medicine Cost Optimization"
        title="Compare Equivalent Medicines"
        subtitle="Strict matching on active ingredients, strength, dosage form, route, and release mechanism."
      />
      <Card className="mb-5 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-[#8A958D]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search brand, generic name, or ingredient..."
            className="w-full rounded-2xl border border-[#DCE4DA] py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </Card>

      {comparison && (
        <Card className="mb-5 space-y-3 border-[#6E8967]/40 bg-[#DCE6D9]/40">
          <div className="flex items-start gap-2 text-xs text-[#8F5B10]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{comparison.disclaimer}</p>
          </div>
          <h3 className="text-sm font-semibold text-[#141B16]">
            Strict Equivalence Results for {comparison.referenceProduct.brandName}
          </h3>
          {comparison.alternatives.length === 0 ? (
            <p className="text-xs text-[#5F6B62]">No strictly matching equivalent products found.</p>
          ) : (
            <div className="space-y-2.5">
              {comparison.alternatives.map((a) => (
                <div key={a.product.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE4DA] bg-white p-3">
                  <div>
                    <p className="font-semibold text-[#141B16]">{a.product.brandName}</p>
                    <p className="text-xs text-[#5F6B62]">{a.assumption}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#6E8967]">{formatINR(a.product.price)} / {a.product.packSize} {a.product.packUnit}</p>
                    {a.potentialSavingsPercent !== null && a.potentialSavingsPercent > 0 && (
                      <p className="text-xs font-medium text-[#4B7A47]">
                        ~{a.potentialSavingsPercent}% lower per unit
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {(query.data?.items ?? []).length === 0 ? (
        <EmptyState
          icon={<Pill className="h-5 w-5" />}
          title="No medicine records found"
          description="Add medicines via Admin or seed demo catalog records."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(query.data?.items ?? []).map((m) => (
            <Card key={m.id} hoverable className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-[#141B16]">{m.brandName}</h3>
                  <ProvenanceBadge status={m.provenance?.verificationStatus} />
                </div>
                <p className="mt-1 text-xs text-[#5F6B62]">
                  {m.genericName} â€¢ {m.dosageForm} â€¢ {m.route} â€¢ {m.releaseType}
                </p>
                <p className="mt-2 text-base font-bold text-[#6E8967]">
                  {formatINR(m.price)} ({m.packSize} {m.packUnit})
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => void compare(m.id)}>
                Compare Equivalent Formulations
              </Button>
            </Card>
          ))}
        </div>
      )}
    </PatientLayout>
  );
}
