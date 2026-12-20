import { useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileSearch, Play, Plus, ShieldAlert, Trash2, Upload } from 'lucide-react';
import type { BillFindingSummary, BillItemSummary, BillSummary } from '@medonly/shared-types';
import { apiRequest, getAccessToken, getApiBaseUrl } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, PageHeader, formatINR } from '../../components/ui';

export function BillAnalyzerPage() {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemUnit, setItemUnit] = useState('');
  const [itemTotal, setItemTotal] = useState('');

  const listQuery = useQuery({
    queryKey: ['bills'],
    queryFn: () => apiRequest<{ items: BillSummary[] }>('/bills'),
  });

  const detailQuery = useQuery({
    queryKey: ['bill', selectedId],
    queryFn: () =>
      apiRequest<{
        bill: BillSummary;
        items: BillItemSummary[];
        findings: BillFindingSummary[];
      }>(`/bills/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return apiRequest<BillSummary>('/bills/upload', { method: 'POST', body: form });
    },
    onSuccess: (bill) => {
      setError('');
      setSelectedId(bill.id);
      void qc.invalidateQueries({ queryKey: ['bills'] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Upload failed.'),
  });

  const addItemMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/bills/${selectedId}/items`, {
        method: 'POST',
        body: JSON.stringify({
          originalDescription: itemDesc,
          quantity: Number(itemQty),
          unitPrice: itemUnit ? Number(itemUnit) : null,
          totalAmount: itemTotal ? Number(itemTotal) : null,
        }),
      }),
    onSuccess: () => {
      setItemDesc('');
      setItemUnit('');
      setItemTotal('');
      void qc.invalidateQueries({ queryKey: ['bill', selectedId] });
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: () => apiRequest(`/bills/${selectedId}/analyze`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['bill', selectedId] });
      void qc.invalidateQueries({ queryKey: ['bills'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/bills/${id}`, { method: 'DELETE' }),
    onSuccess: (_d, id) => {
      if (selectedId === id) setSelectedId(null);
      void qc.invalidateQueries({ queryKey: ['bills'] });
    },
  });

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadMutation.mutate(file);
  };

  const downloadPdf = async () => {
    if (!selectedId) return;
    const token = getAccessToken();
    const res = await fetch(`${getApiBaseUrl()}/bills/${selectedId}/report`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medonly-bill-report-${selectedId}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const bills = listQuery.data?.items ?? [];
  const detail = detailQuery.data;

  return (
    <PatientLayout>
      <PageHeader
        eyebrow="Bill Verification"
        title="Medical Bill Analyzer"
        subtitle="Upload bills securely, validate totals deterministically, and flag items requiring verification."
      />
      {error && <div className="mb-4"><ErrorState message={error} /></div>}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Card>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD7DB] bg-[#F8FBFA] p-5 text-center hover:border-[#0AA58F]">
              <Upload className="h-6 w-6 text-[#0AA58F]" />
              <span className="mt-2 text-sm font-medium text-[#172B3A]">Upload PDF / Image</span>
              <span className="mt-0.5 text-xs text-[#667780]">Max 10 MB â€¢ Private storage</span>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={handleFile} className="hidden" />
            </label>
            <p className="mt-3 text-center text-[11px] text-[#89969D]">
              Stored privately with strict owner-only access.
            </p>
          </Card>

          <Card className="p-3">
            <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-[#667780]">Bill History</p>
            {bills.length === 0 ? (
              <p className="px-2 py-4 text-xs text-[#667780]">No bills uploaded yet.</p>
            ) : (
              <ul className="space-y-1">
                {bills.map((b) => (
                  <li
                    key={b.id}
                    className={`flex items-center justify-between rounded-2xl px-2.5 py-2 text-xs ${
                      selectedId === b.id ? 'bg-[#DDF8EE] text-[#087B70]' : 'hover:bg-[#F8FBFA]'
                    }`}
                  >
                    <button onClick={() => setSelectedId(b.id)} className="min-w-0 flex-1 truncate text-left font-medium cursor-pointer">
                      {b.originalFileName}
                    </button>
                    <button onClick={() => deleteMutation.mutate(b.id)} className="ml-2 text-[#899AA3] hover:text-[#DC2626] cursor-pointer" aria-label="Delete bill">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card>
          {!detail ? (
            <EmptyState
              icon={<FileSearch className="h-5 w-5" />}
              title="Select or upload a medical bill"
              description="Automated OCR requires an OCR provider configured on the AI service. Line items can always be entered manually for deterministic verification."
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EBED] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#172B3A]">{detail.bill.originalFileName}</h2>
                  <p className="text-xs text-[#667780]">Status: {detail.bill.processingStatus.replace(/_/g, ' ')}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => analyzeMutation.mutate()} loading={analyzeMutation.isPending}>
                    <Play className="h-3.5 w-3.5" /> Run Analysis
                  </Button>
                  <Button size="sm" variant="outline" onClick={downloadPdf}>
                    <Download className="h-3.5 w-3.5" /> PDF Report
                  </Button>
                </div>
              </div>

              {detail.bill.arithmeticValidation && (
                <div className="rounded-2xl border border-[#172B3A]/10 bg-[#F8FBFA] p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#172B3A]">Arithmetic Check</span>
                    <Badge tone={detail.bill.arithmeticValidation.status === 'MATCH' ? 'success' : 'warning'}>
                      {detail.bill.arithmeticValidation.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#667780]">{detail.bill.arithmeticValidation.explanation}</p>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-sm font-semibold text-[#172B3A]">Add Line Item (Manual / Correction)</h3>
                <div className="grid gap-2 sm:grid-cols-[1fr_70px_90px_90px_auto]">
                  <input value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} placeholder="Description (e.g., CBC Test)" className="rounded-2xl border border-[#172B3A]/10 px-2.5 py-2 text-xs" />
                  <input value={itemQty} onChange={(e) => setItemQty(e.target.value)} type="number" placeholder="Qty" className="rounded-2xl border border-[#172B3A]/10 px-2.5 py-2 text-xs" />
                  <input value={itemUnit} onChange={(e) => setItemUnit(e.target.value)} type="number" placeholder="Unit â‚¹" className="rounded-2xl border border-[#172B3A]/10 px-2.5 py-2 text-xs" />
                  <input value={itemTotal} onChange={(e) => setItemTotal(e.target.value)} type="number" placeholder="Total â‚¹" className="rounded-2xl border border-[#172B3A]/10 px-2.5 py-2 text-xs" />
                  <Button size="sm" onClick={() => addItemMutation.mutate()} disabled={!itemDesc.trim()}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold text-[#172B3A]">Extracted / Recorded Items ({detail.items.length})</h3>
                {detail.items.length === 0 ? (
                  <p className="text-xs text-[#667780]">No line items yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E4EBED] text-xs">
                    {detail.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-[#172B3A]">{item.originalDescription}</p>
                          <p className="text-[#667780]">{item.category} â€¢ Qty: {item.quantity ?? 'â€”'} â€¢ Unit: {formatINR(item.unitPrice)}</p>
                        </div>
                        <span className="font-semibold text-[#172B3A]">{formatINR(item.totalAmount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#172B3A]">
                  <FileSearch className="h-4 w-4 text-[#0AA58F]" />
                  Findings Requiring Verification ({detail.findings.length})
                </h3>
                {detail.findings.length === 0 ? (
                  <p className="text-xs text-[#667780]">No discrepancies flagged. Click Analyze after adding items.</p>
                ) : (
                  <div className="space-y-2.5">
                    {detail.findings.map((f) => (
                      <li key={f.id} className="rounded-2xl border border-[#F2C97D] bg-[#FFF8EC] p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#9A6012]">{f.description}</span>
                          <Badge tone="warning">{f.severity}</Badge>
                        </div>
                        <p className="mt-1 text-[#85520E]">{f.reason}</p>
                      </li>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-xs text-[#667780]">{detail.bill.disclaimer}</p>
            </div>
          )}
        </Card>
      </div>
    </PatientLayout>
  );
}
