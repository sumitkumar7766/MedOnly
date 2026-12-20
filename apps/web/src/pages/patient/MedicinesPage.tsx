import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Search } from 'lucide-react';
import type { MedicineComparisonResult, MedicineProductSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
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
        title="Medicine Cost Optimizer"
        subtitle="Strict active-ingredient, strength, form, route, and release-type matching. Confirm switches with your doctor or pharmacist."
      />
      <Card className="mb-5">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-[#94A3B8]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search brand, generic name, or ingredient..."
            className="w-full rounded-lg border border-[#E2E8F0] py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </Card>

      {comparison && (
        <Card className="mb-5 space-y-3 border-[#0D9488]/40 bg-[#E8F7F4]/40">
          <div className="flex items-start gap-2 text-xs text-[#92400E]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{comparison.disclaimer}</p>
          </div>
          <h3 className="text-sm font-semibold text-[#172B35]">
            Strict Equivalence Results for {comparison.referenceProduct.brandName}
          </h3>
          {comparison.alternatives.length === 0 ? (
            <p className="text-xs text-[#64748B]">No strictly matching equivalent products found.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {comparison.alternatives.map((a) => (
                <li key={a.product.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white p-3">
                  <div>
                    <p className="font-semibold text-[#172B35]">{a.product.brandName}</p>
                    <p className="text-xs text-[#64748B]">{a.assumption}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#0D9488]">{formatINR(a.product.price)} / {a.product.packSize} {a.product.packUnit}</p>
                    {a.potentialSavingsPercent !== null && a.potentialSavingsPercent > 0 && (
                      <p className="text-xs font-medium text-[#16A34A]">
                        ~{a.potentialSavingsPercent}% lower per unit
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {(query.data?.items ?? []).length === 0 ? (
        <EmptyState title="No medicine records found" description="Add medicines in Admin or seed demo catalog records." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(query.data?.items ?? []).map((m) => (
            <Card key={m.id} className="flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-[#172B35]">{m.brandName}</h3>
                  <ProvenanceBadge status={m.provenance?.verificationStatus} />
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {m.genericName} • {m.dosageForm} • {m.route} • {m.releaseType}
                </p>
                <p className="mt-2 text-base font-bold text-[#0D9488]">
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
