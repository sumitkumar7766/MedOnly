import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Bot,
  Calculator,
  Copy,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AiHealthcareEstimateResult,
  HealthcareCostCategoryDef,
  HealthcareEstimateStatus,
  HealthcareEstimateSummary,
  QuickHealthcareEstimateResult,
  TreatmentSummary,
} from '@medonly/shared-types';
import { apiRequest, getAccessToken, getApiBaseUrl } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  ProvenanceBadge,
  formatINR,
} from '../../components/ui';

type Mode = 'QUICK' | 'CUSTOM' | 'AI';

interface DraftItem {
  localId: string;
  name: string;
  category: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  notes: string;
}

const HOSPITAL_TYPE_OPTIONS = [
  { value: 'NOT_SURE', label: 'Not sure' },
  { value: 'GOVERNMENT', label: 'Government' },
  { value: 'PRIVATE', label: 'Private' },
  { value: 'TRUST_CHARITABLE', label: 'Trust / Charitable' },
];

const ROOM_OPTIONS = [
  { value: 'NOT_APPLICABLE', label: 'Not applicable' },
  { value: 'GENERAL_WARD', label: 'General Ward' },
  { value: 'SHARED_ROOM', label: 'Shared Room' },
  { value: 'SEMI_PRIVATE', label: 'Semi-Private Room' },
  { value: 'PRIVATE_ROOM', label: 'Private Room' },
  { value: 'DELUXE_ROOM', label: 'Deluxe Room' },
  { value: 'ICU', label: 'ICU' },
];

const QUICK_ADD_ITEMS = [
  { name: 'Doctor / Consultation Fees', category: 'CONSULTATION', unit: 'visit' },
  { name: 'Hospital Charges', category: 'HOSPITALIZATION', unit: 'package' },
  { name: 'Room Charges', category: 'HOSPITALIZATION', unit: 'day' },
  { name: 'Surgery / Procedure Charges', category: 'SURGERY_PROCEDURES', unit: 'procedure' },
  { name: 'Diagnostic Tests', category: 'DIAGNOSTICS', unit: 'test' },
  { name: 'Medicines & Consumables', category: 'MEDICINES', unit: 'bundle' },
  { name: 'Nursing Charges', category: 'HOSPITALIZATION', unit: 'day' },
  { name: 'Medical Equipment', category: 'HOME_HEALTHCARE', unit: 'unit' },
  { name: 'Transport / Ambulance', category: 'OTHER', unit: 'trip' },
  { name: 'Other Expenses', category: 'OTHER', unit: 'unit' },
];

const AI_PROMPTS = [
  'Mujhe Bhopal mein knee replacement ka approximate cost estimate chahiye.',
  'I want to estimate the cost of cataract surgery.',
  'Mujhe fever ke treatment aur tests ka budget banana hai.',
  'Estimate the expenses for a three-day hospital stay.',
  'I need an estimate for dental root canal treatment.',
  'I want to calculate physiotherapy expenses for one month.',
];

function StatusBadge({ status }: { status: HealthcareEstimateStatus }) {
  switch (status) {
    case 'VERIFIED_ESTIMATE':
      return <Badge tone="success">Verified Pricing Estimate</Badge>;
    case 'INDICATIVE_ESTIMATE':
      return <Badge tone="info">Indicative Estimate</Badge>;
    case 'USER_PROVIDED_ESTIMATE':
      return <Badge tone="teal">User-Provided Estimate</Badge>;
    case 'ILLUSTRATIVE_DEMO_ESTIMATE':
      return <Badge tone="warning">Illustrative Demo Estimate</Badge>;
    case 'INSUFFICIENT_PRICING_DATA':
    default:
      return <Badge tone="neutral">Insufficient Pricing Data</Badge>;
  }
}

let seq = 1;
const makeLocalId = () => `row-${Date.now()}-${seq++}`;

export function HealthcareCostEstimatorPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();

  const [mode, setMode] = useState<Mode>('QUICK');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; msg: string } | null>(null);

  // Catalog queries
  const treatmentsQuery = useQuery({
    queryKey: ['hc-treatments'],
    queryFn: () => apiRequest<{ items: TreatmentSummary[] }>('/healthcare-cost/treatments'),
  });
  const categoriesQuery = useQuery({
    queryKey: ['hc-categories'],
    queryFn: () => apiRequest<{ items: HealthcareCostCategoryDef[] }>('/healthcare-cost/categories'),
  });
  const savedQuery = useQuery({
    queryKey: ['hc-saved-estimates'],
    queryFn: () => apiRequest<{ items: HealthcareEstimateSummary[] }>('/healthcare-cost/estimates/my'),
  });

  // Mode A: Quick Estimate state
  const [qTreatmentId, setQTreatmentId] = useState('');
  const [qCustomName, setQCustomName] = useState('');
  const [qCity, setQCity] = useState('Bhopal');
  const [qHospitalType, setQHospitalType] = useState('NOT_SURE');
  const [qRoom, setQRoom] = useState('PRIVATE_ROOM');
  const [qDuration, setQDuration] = useState('');
  const [qResult, setQResult] = useState<QuickHealthcareEstimateResult | null>(null);
  const [qError, setQError] = useState('');
  const [qLoading, setQLoading] = useState(false);

  // Mode B: Custom Manual Builder state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cServiceName, setCServiceName] = useState('');
  const [cCategory, setCCategory] = useState('CONSULTATION');
  const [cCity, setCCity] = useState('Bhopal');
  const [cHospitalName, setCHospitalName] = useState('');
  const [cHospitalType, setCHospitalType] = useState('NOT_SURE');
  const [cRoom, setCRoom] = useState('NOT_APPLICABLE');
  const [cDuration, setCDuration] = useState('');
  const [cDiscount, setCDiscount] = useState('0');
  const [cInsurance, setCInsurance] = useState('0');
  const [cItems, setCItems] = useState<DraftItem[]>([
    { localId: makeLocalId(), name: 'Doctor / Consultation Fees', category: 'CONSULTATION', quantity: '1', unit: 'visit', unitPrice: '0', notes: '' },
  ]);

  // Mode C: AI Estimate state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiCity, setAiCity] = useState('Bhopal');
  const [aiHospitalType, setAiHospitalType] = useState('');
  const [aiRoom, setAiRoom] = useState('');
  const [aiResult, setAiResult] = useState<AiHealthcareEstimateResult | null>(null);
  const [aiError, setAiError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const liveTotals = useMemo(() => {
    const subtotal = cItems.reduce((sum, row) => {
      const qty = Math.max(0, Number(row.quantity) || 0);
      const price = Math.max(0, Number(row.unitPrice) || 0);
      return sum + qty * price;
    }, 0);
    const discount = Math.max(0, Math.min(subtotal, Number(cDiscount) || 0));
    const net = Math.max(0, subtotal - discount);
    const insurance = Math.max(0, Math.min(net, Number(cInsurance) || 0));
    const outOfPocket = Math.max(0, net - insurance);
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      discount: Math.round(discount * 100) / 100,
      net: Math.round(net * 100) / 100,
      insurance: Math.round(insurance * 100) / 100,
      outOfPocket: Math.round(outOfPocket * 100) / 100,
    };
  }, [cItems, cDiscount, cInsurance]);

  const handleQuickEstimate = async (e: FormEvent) => {
    e.preventDefault();
    if (!qTreatmentId && !qCustomName.trim()) {
      setQError('Select a treatment or enter a custom service name.');
      return;
    }
    setQError('');
    setQLoading(true);
    try {
      const data = await apiRequest<QuickHealthcareEstimateResult>('/healthcare-cost/estimate', {
        method: 'POST',
        body: JSON.stringify({
          treatmentId: qTreatmentId || undefined,
          serviceName: qCustomName.trim() || undefined,
          city: qCity.trim() || 'Bhopal',
          hospitalType: qHospitalType,
          roomCategory: qRoom,
          duration: qDuration ? Number(qDuration) : null,
        }),
      });
      setQResult(data);
    } catch (err) {
      setQError(err instanceof Error ? err.message : 'Estimate request failed.');
    } finally {
      setQLoading(false);
    }
  };

  const handleAiEstimate = async (e: FormEvent) => {
    e.preventDefault();
    if (aiPrompt.trim().length < 3) {
      setAiError('Describe the healthcare service you want to estimate.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const res = await apiRequest<AiHealthcareEstimateResult>('/healthcare-cost/estimate/ai', {
        method: 'POST',
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          city: aiCity.trim() || undefined,
          hospitalType: aiHospitalType || undefined,
          roomCategory: aiRoom || undefined,
          language: i18n.language || 'en',
        }),
      });
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI estimation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const saveCustomMutation = useMutation({
    mutationFn: async () => {
      if (!cServiceName.trim()) throw new Error('Enter a treatment or service name.');
      const payload = {
        serviceName: cServiceName.trim(),
        category: cCategory,
        city: cCity.trim() || 'Bhopal',
        hospitalName: cHospitalName.trim() || null,
        hospitalType: cHospitalType,
        roomCategory: cRoom,
        duration: cDuration ? Number(cDuration) : null,
        discount: Math.max(0, Number(cDiscount) || 0),
        confirmedInsuranceCoverage: Math.max(0, Number(cInsurance) || 0),
        items: cItems
          .filter((r) => r.name.trim().length > 0)
          .map((r) => ({
            name: r.name.trim(),
            category: r.category,
            quantity: Math.max(0, Number(r.quantity) || 0),
            unit: r.unit.trim() || 'unit',
            unitPrice: Math.max(0, Number(r.unitPrice) || 0),
            source: 'USER_PROVIDED' as const,
            notes: r.notes.trim() || undefined,
          })),
        save: true,
      };
      if (payload.items.length === 0) throw new Error('Add at least one expense line item.');
      if (editingId) {
        return apiRequest<{ estimate: HealthcareEstimateSummary }>(`/healthcare-cost/estimate/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiRequest<{ estimate: HealthcareEstimateSummary }>('/healthcare-cost/estimate/custom', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      setFeedback({ tone: 'success', msg: editingId ? 'Saved estimate updated.' : 'Custom estimate saved.' });
      void qc.invalidateQueries({ queryKey: ['hc-saved-estimates'] });
    },
    onError: (err) => {
      setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Could not save estimate.' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/healthcare-cost/estimate/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      if (editingId === id) setEditingId(null);
      setFeedback({ tone: 'success', msg: 'Estimate deleted.' });
      void qc.invalidateQueries({ queryKey: ['hc-saved-estimates'] });
    },
  });

  const loadIntoBuilder = (est: HealthcareEstimateSummary, asDuplicate = false) => {
    setEditingId(asDuplicate ? null : est.id);
    setCServiceName(asDuplicate ? `${est.serviceName} (Copy)` : est.serviceName);
    setCCategory(est.category);
    setCCity(est.city);
    setCHospitalName(est.hospitalName || '');
    setCHospitalType(est.hospitalType);
    setCRoom(est.roomCategory);
    setCDuration(est.duration ? String(est.duration) : '');
    setCDiscount(String(est.discount || 0));
    setCInsurance(String(est.confirmedInsuranceCoverage || 0));
    setCItems(
      est.items.map((it) => ({
        localId: makeLocalId(),
        name: it.name,
        category: it.category,
        quantity: String(it.quantity),
        unit: it.unit || 'unit',
        unitPrice: String(it.unitPrice),
        notes: it.notes || '',
      })),
    );
    setMode('CUSTOM');
    setFeedback(null);
  };

  const prefillCustomFromAi = (ai: AiHealthcareEstimateResult) => {
    setEditingId(null);
    setCServiceName(ai.serviceName);
    setCCategory(ai.category || 'OTHER');
    setCCity(ai.city || 'Bhopal');
    setCHospitalType(ai.hospitalType || 'NOT_SURE');
    setCRoom(ai.roomCategory || 'NOT_APPLICABLE');
    setCDuration(ai.duration ? String(ai.duration) : '');
    const seededItems: DraftItem[] =
      ai.costBreakdown.length > 0
        ? ai.costBreakdown.map((b) => ({
            localId: makeLocalId(),
            name: b.category,
            category: ai.category || 'OTHER',
            quantity: '1',
            unit: 'unit',
            unitPrice: String(b.minimum || 0),
            notes: `Source: ${b.source} (${b.confidence})`,
          }))
        : ai.suggestedExpenseCategories.map((cat) => ({
            localId: makeLocalId(),
            name: cat,
            category: ai.category || 'OTHER',
            quantity: '1',
            unit: 'unit',
            unitPrice: '0',
            notes: '',
          }));
    setCItems(seededItems);
    setMode('CUSTOM');
  };

  const downloadPdf = async (id: string) => {
    const token = getAccessToken();
    const res = await fetch(`${getApiBaseUrl()}/healthcare-cost/estimate/${id}/pdf`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      setFeedback({ tone: 'danger', msg: 'PDF download failed.' });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medonly-estimate-${id.slice(-6)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareEstimate = async (est: HealthcareEstimateSummary) => {
    const text = `${est.serviceName} (${est.city}) — Out-of-pocket estimate: ${formatINR(est.outOfPocketEstimate)} (Subtotal: ${formatINR(est.subtotal)}, Discount: ${formatINR(est.discount)}, Confirmed Insurance: ${formatINR(est.confirmedInsuranceCoverage)}). ${t('cost.disclaimer')}`;
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ tone: 'success', msg: 'Estimate summary copied to clipboard.' });
    } catch {
      setFeedback({ tone: 'danger', msg: 'Could not copy summary.' });
    }
  };

  const resetBuilder = () => {
    if (!window.confirm('Reset all custom expense line items?')) return;
    setEditingId(null);
    setCServiceName('');
    setCHospitalName('');
    setCDiscount('0');
    setCInsurance('0');
    setCItems([
      { localId: makeLocalId(), name: 'Doctor / Consultation Fees', category: 'CONSULTATION', quantity: '1', unit: 'visit', unitPrice: '0', notes: '' },
    ]);
  };

  const categories = categoriesQuery.data?.items ?? [];
  const savedEstimates = savedQuery.data?.items ?? [];

  return (
    <PatientLayout>
      <PageHeader
        eyebrow={t('nav.costIntelligence')}
        title={t('cost.title')}
        subtitle={t('cost.subtitle')}
      />

      {feedback && (
        <div className="mb-4">
          <Alert tone={feedback.tone}>{feedback.msg}</Alert>
        </div>
      )}

      {/* 3 Mode Selectors */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          { id: 'QUICK' as const, label: t('cost.quickMode'), desc: 'Predefined treatments & DB ranges', icon: Calculator },
          { id: 'CUSTOM' as const, label: t('cost.customMode'), desc: 'Manual itemized expense builder', icon: Edit3 },
          { id: 'AI' as const, label: t('cost.aiMode'), desc: 'Natural-language OpenRouter assistant', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                active
                  ? 'border-[#0AA58F] bg-[#EFFAF6] shadow-sm'
                  : 'border-[#172B3A]/10 bg-white/80 hover:bg-white'
              }`}
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-[#0AA58F] text-white' : 'bg-[#DDF8EE] text-[#087B70]'}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#172B3A]">{tab.label}</p>
                <p className="truncate text-xs text-[#667780]">{tab.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* MODE A — QUICK ESTIMATE */}
      {mode === 'QUICK' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <form onSubmit={handleQuickEstimate} className="space-y-4">
              {qError && <ErrorState message={qError} />}
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#172B3A]">{t('cost.serviceName')}</label>
                <select
                  value={qTreatmentId}
                  onChange={(e) => {
                    setQTreatmentId(e.target.value);
                    if (e.target.value) setQCustomName('');
                  }}
                  className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Select catalog treatment...</option>
                  {(treatmentsQuery.data?.items ?? []).map((tr) => (
                    <option key={tr.id} value={tr.id}>{tr.name} ({tr.category})</option>
                  ))}
                </select>
                <input
                  value={qCustomName}
                  onChange={(e) => {
                    setQCustomName(e.target.value);
                    if (e.target.value) setQTreatmentId('');
                  }}
                  placeholder="...or type any custom healthcare service"
                  className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-[#172B3A]">{t('cost.city')}</label>
                  <input
                    value={qCity}
                    onChange={(e) => setQCity(e.target.value)}
                    className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-[#172B3A]">{t('cost.hospitalType')}</label>
                  <select
                    value={qHospitalType}
                    onChange={(e) => setQHospitalType(e.target.value)}
                    className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm"
                  >
                    {HOSPITAL_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-[#172B3A]">{t('cost.roomCategory')}</label>
                  <select
                    value={qRoom}
                    onChange={(e) => setQRoom(e.target.value)}
                    className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm"
                  >
                    {ROOM_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-[#172B3A]">{t('cost.duration')}</label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={qDuration}
                    onChange={(e) => setQDuration(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" loading={qLoading}>
                {t('cost.calculate')}
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-7">
            <h2 className="text-base font-bold text-[#172B3A]">{t('cost.estimatedRange')}</h2>
            {!qResult ? (
              <div className="mt-4 flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD7DB] bg-[#F8FBFA]/70 p-6 text-center">
                <Calculator className="mb-3 h-7 w-7 text-[#0AA58F]" />
                <p className="text-sm font-semibold text-[#172B3A]">Select a treatment or service</p>
                <p className="mt-1 max-w-sm text-xs text-[#667780]">
                  We check active MedOnly pricing records first. Missing data? Switch seamlessly to Custom Estimate or AI Estimate.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setMode('CUSTOM')}>
                    {t('cost.switchToCustom')}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setMode('AI')}>
                    {t('cost.aiMode')}
                  </Button>
                </div>
              </div>
            ) : !qResult.available ? (
              <div className="mt-4 space-y-4">
                <StatusBadge status={qResult.estimateStatus} />
                <EmptyState
                  icon={<Calculator className="h-5 w-5" />}
                  title="Reliable pricing data unavailable"
                  description={qResult.reason || 'No active records match this combination.'}
                  action={
                    <Button
                      size="sm"
                      onClick={() => {
                        setCServiceName(qResult.serviceName);
                        setCCity(qResult.city);
                        setCHospitalType(qResult.hospitalType);
                        setCRoom(qResult.roomCategory);
                        setMode('CUSTOM');
                      }}
                    >
                      {t('cost.switchToCustom')}
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                <div className="rounded-2xl border border-[#C8E7E5] bg-[#EFFAF6] p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={qResult.estimateStatus} />
                    {qResult.sourceInformation[0] && (
                      <ProvenanceBadge status={qResult.sourceInformation[0].verificationStatus} />
                    )}
                  </div>
                  <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#172B3A] tabular-nums">
                    {formatINR(qResult.minimumCost)} – {formatINR(qResult.maximumCost)}
                  </p>
                  {qResult.midpointCost !== null && (
                    <p className="mt-1 text-xs font-medium text-[#087B70]">
                      Midpoint: {formatINR(qResult.midpointCost)}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-[#667780]">
                    {qResult.serviceName} • {qResult.city} • {qResult.roomCategory.replace(/_/g, ' ')}
                  </p>
                </div>

                {qResult.costComponents.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E4EBED] text-[#667780]">
                          <th className="py-2 font-semibold">Expense Category</th>
                          <th className="py-2 text-right font-semibold">Estimated Cost</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4EBED]">
                        {qResult.costComponents.map((c, idx) => (
                          <tr key={idx}>
                            <td className="py-2 text-[#182B35]">{c.label}</td>
                            <td className="py-2 text-right font-semibold tabular-nums">
                              {formatINR(c.minimumAmount)} – {formatINR(c.maximumAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {qResult.limitations.map((l, i) => (
                  <p key={i} className="text-xs text-[#9A6012]">• {l}</p>
                ))}
                <p className="text-[11px] text-[#667780]">{qResult.disclaimer}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* MODE B — CUSTOM MANUAL ESTIMATE BUILDER */}
      {mode === 'CUSTOM' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#172B3A]">
                  {editingId ? 'Edit Saved Estimate' : 'Build Custom Estimate'}
                </h2>
                <Button size="sm" variant="ghost" onClick={resetBuilder}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#172B3A]">{t('cost.serviceName')} *</label>
                  <input
                    value={cServiceName}
                    onChange={(e) => setCServiceName(e.target.value)}
                    placeholder="e.g., Dental Root Canal, Knee Replacement, Fever Checkup"
                    className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#172B3A]">{t('cost.category')}</label>
                  <select
                    value={cCategory}
                    onChange={(e) => setCCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm"
                  >
                    {(categories.length ? categories : [{ id: 'OTHER', label: 'Other Healthcare Services' }]).map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#172B3A]">{t('cost.city')}</label>
                  <input
                    value={cCity}
                    onChange={(e) => setCCity(e.target.value)}
                    className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#172B3A]">Hospital Name (optional)</label>
                  <input
                    value={cHospitalName}
                    onChange={(e) => setCHospitalName(e.target.value)}
                    className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#172B3A]">{t('cost.hospitalType')}</label>
                  <select
                    value={cHospitalType}
                    onChange={(e) => setCHospitalType(e.target.value)}
                    className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm"
                  >
                    {HOSPITAL_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#172B3A]">{t('cost.roomCategory')}</label>
                    <select
                      value={cRoom}
                      onChange={(e) => setCRoom(e.target.value)}
                      className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-2 text-xs"
                    >
                      {ROOM_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#172B3A]">Days</label>
                    <input
                      type="number"
                      min={0}
                      value={cDuration}
                      onChange={(e) => setCDuration(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Quick-add category chips */}
              <div>
                <p className="mb-2 text-xs font-semibold text-[#667780]">Quick-Add Expense Categories</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_ADD_ITEMS.map((q) => (
                    <button
                      key={q.name}
                      type="button"
                      onClick={() =>
                        setCItems((prev) => [
                          ...prev,
                          { localId: makeLocalId(), name: q.name, category: q.category, quantity: '1', unit: q.unit, unitPrice: '0', notes: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[#0AA58F]/25 bg-[#EFFAF6] px-2.5 py-1 text-[11px] font-medium text-[#087B70] hover:bg-[#DDF8EE] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> {q.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Expense Line Items */}
              <div className="space-y-3">
                {cItems.map((row) => {
                  const rowTotal = Math.max(0, Number(row.quantity) || 0) * Math.max(0, Number(row.unitPrice) || 0);
                  return (
                    <div key={row.localId} className="rounded-2xl border border-[#E4EBED] bg-[#F8FBFA] p-3">
                      <div className="grid gap-2 sm:grid-cols-12">
                        <input
                          value={row.name}
                          onChange={(e) =>
                            setCItems((prev) => prev.map((it) => (it.localId === row.localId ? { ...it, name: e.target.value } : it)))
                          }
                          placeholder="Expense name"
                          className="rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                        />
                        <input
                          type="number"
                          min={0}
                          value={row.quantity}
                          onChange={(e) =>
                            setCItems((prev) => prev.map((it) => (it.localId === row.localId ? { ...it, quantity: e.target.value } : it)))
                          }
                          placeholder="Qty"
                          className="rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                        />
                        <input
                          value={row.unit}
                          onChange={(e) =>
                            setCItems((prev) => prev.map((it) => (it.localId === row.localId ? { ...it, unit: e.target.value } : it)))
                          }
                          placeholder="Unit"
                          className="rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                        />
                        <input
                          type="number"
                          min={0}
                          value={row.unitPrice}
                          onChange={(e) =>
                            setCItems((prev) => prev.map((it) => (it.localId === row.localId ? { ...it, unitPrice: e.target.value } : it)))
                          }
                          placeholder="Unit ₹"
                          className="rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                        />
                        <div className="flex items-center justify-end gap-1 sm:col-span-2">
                          <span className="text-xs font-bold text-[#172B3A] tabular-nums">{formatINR(rowTotal)}</span>
                          <button
                            type="button"
                            title="Duplicate"
                            onClick={() =>
                              setCItems((prev) => [...prev, { ...row, localId: makeLocalId() }])
                            }
                            className="rounded p-1 text-[#667780] hover:bg-white cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Remove"
                            onClick={() =>
                              setCItems((prev) => (prev.length > 1 ? prev.filter((it) => it.localId !== row.localId) : prev))
                            }
                            className="rounded p-1 text-[#667780] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <input
                        value={row.notes}
                        onChange={(e) =>
                          setCItems((prev) => prev.map((it) => (it.localId === row.localId ? { ...it, notes: e.target.value } : it)))
                        }
                        placeholder="Optional notes"
                        className="mt-2 w-full rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-1 text-[11px]"
                      />
                    </div>
                  );
                })}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setCItems((prev) => [
                      ...prev,
                      { localId: makeLocalId(), name: '', category: cCategory, quantity: '1', unit: 'unit', unitPrice: '0', notes: '' },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> {t('cost.addExpense')}
                </Button>
              </div>
            </Card>
          </div>

          {/* Live Summary Panel */}
          <Card className="h-fit space-y-4 lg:col-span-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#172B3A]">Estimate Summary</h3>
              <StatusBadge status="USER_PROVIDED_ESTIMATE" />
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#667780]">{t('cost.subtotal')}</span>
                <span className="font-semibold tabular-nums">{formatINR(liveTotals.subtotal)}</span>
              </div>
              <div className="space-y-1">
                <label className="text-[#667780]">{t('cost.discount')} (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={cDiscount}
                  onChange={(e) => setCDiscount(e.target.value)}
                  className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex justify-between border-t border-[#E4EBED] pt-2">
                <span className="text-[#667780]">{t('cost.netCost')}</span>
                <span className="font-semibold tabular-nums">{formatINR(liveTotals.net)}</span>
              </div>
              <div className="space-y-1">
                <label className="text-[#667780]">{t('cost.insuranceCoverage')} (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={cInsurance}
                  onChange={(e) => setCInsurance(e.target.value)}
                  className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-1.5 text-xs"
                />
                <p className="text-[10px] text-[#9A6012]">Only enter confirmed insurance benefits.</p>
              </div>
              <div className="flex justify-between rounded-2xl bg-[#EFFAF6] p-3 text-sm font-bold text-[#087B70]">
                <span>{t('cost.outOfPocket')}</span>
                <span className="tabular-nums">{formatINR(liveTotals.outOfPocket)}</span>
              </div>
            </div>

            <Button
              className="w-full"
              loading={saveCustomMutation.isPending}
              onClick={() => saveCustomMutation.mutate()}
            >
              <Save className="h-4 w-4" /> {editingId ? 'Update Saved Estimate' : t('cost.saveEstimate')}
            </Button>
            <p className="text-[11px] leading-relaxed text-[#667780]">{t('cost.disclaimer')}</p>
          </Card>
        </div>
      )}

      {/* MODE C — AI-ASSISTED ESTIMATE */}
      {mode === 'AI' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-5">
            <form onSubmit={handleAiEstimate} className="space-y-3">
              {aiError && <ErrorState message={aiError} />}
              <label className="block text-sm font-semibold text-[#172B3A]">
                Describe your healthcare expense need
              </label>
              <textarea
                rows={4}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={t('cost.aiPromptPlaceholder')}
                className="w-full rounded-2xl border border-[#172B3A]/10 bg-white p-3 text-sm focus:border-[#0AA58F] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={aiCity}
                  onChange={(e) => setAiCity(e.target.value)}
                  placeholder="City (optional)"
                  className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
                />
                <select
                  value={aiHospitalType}
                  onChange={(e) => setAiHospitalType(e.target.value)}
                  className="rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="">Hospital type (auto)</option>
                  {HOSPITAL_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <select
                value={aiRoom}
                onChange={(e) => setAiRoom(e.target.value)}
                className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs"
              >
                <option value="">Room category (auto)</option>
                {ROOM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <Button type="submit" className="w-full" loading={aiLoading}>
                <Sparkles className="h-4 w-4" /> {t('cost.askAi')}
              </Button>
            </form>

            <div className="space-y-2 border-t border-[#E4EBED] pt-3">
              <p className="text-xs font-semibold text-[#667780]">Suggested prompts</p>
              <div className="flex flex-col gap-1.5">
                {AI_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAiPrompt(p)}
                    className="rounded-xl border border-[#172B3A]/10 bg-[#F8FBFA] px-3 py-2 text-left text-xs text-[#182B35] hover:border-[#0AA58F]/40 hover:bg-[#EFFAF6] cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-7">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#172B3A]">
              <Bot className="h-4 w-4 text-[#0AA58F]" />
              AI-Assisted Cost Summary
            </h2>
            {!aiResult ? (
              <div className="mt-4 flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD7DB] bg-[#F8FBFA]/70 p-6 text-center">
                <Sparkles className="mb-3 h-7 w-7 text-[#0AA58F]" />
                <p className="text-sm font-semibold text-[#172B3A]">Ask in English or Hinglish</p>
                <p className="mt-1 max-w-sm text-xs text-[#667780]">
                  Powered by OpenRouter server-side. AI never invents prices — it extracts your request and grounds figures strictly in MedOnly database records.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={aiResult.estimateStatus} />
                  <Badge tone="neutral">{aiResult.aiProvider} • {aiResult.aiModel}</Badge>
                </div>

                <dl className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F8FBFA] p-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-[#89969D]">Service</dt>
                    <dd className="font-semibold text-[#172B3A]">{aiResult.serviceName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#89969D]">City</dt>
                    <dd className="font-semibold text-[#172B3A]">{aiResult.city}</dd>
                  </div>
                  <div>
                    <dt className="text-[#89969D]">Hospital Type</dt>
                    <dd className="font-semibold text-[#172B3A]">{aiResult.hospitalType.replace(/_/g, ' ')}</dd>
                  </div>
                  <div>
                    <dt className="text-[#89969D]">Room</dt>
                    <dd className="font-semibold text-[#172B3A]">{aiResult.roomCategory.replace(/_/g, ' ')}</dd>
                  </div>
                  <div>
                    <dt className="text-[#89969D]">Duration</dt>
                    <dd className="font-semibold text-[#172B3A]">{aiResult.duration ? `${aiResult.duration} days` : 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt className="text-[#89969D]">DB Range</dt>
                    <dd className="font-bold text-[#0AA58F]">
                      {aiResult.costRange.minimum !== null && aiResult.costRange.maximum !== null
                        ? `${formatINR(aiResult.costRange.minimum)} – ${formatINR(aiResult.costRange.maximum)}`
                        : 'Unavailable'}
                    </dd>
                  </div>
                </dl>

                {aiResult.clarificationQuestion && (
                  <div className="flex items-start gap-2 rounded-2xl border border-[#3675B9]/25 bg-[#F1F7FF] p-3 text-xs text-[#2B5D93]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p><strong>Follow-up question:</strong> {aiResult.clarificationQuestion}</p>
                  </div>
                )}

                <p className="whitespace-pre-line text-sm leading-relaxed text-[#182B35]">
                  {aiResult.explanation}
                </p>

                {aiResult.suggestedExpenseCategories.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-[#667780]">Suggested expense categories to budget for:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {aiResult.suggestedExpenseCategories.map((c) => (
                        <Badge key={c} tone="teal">{c}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => prefillCustomFromAi(aiResult)}>
                    <Edit3 className="h-3.5 w-3.5" /> Customize in Manual Builder
                  </Button>
                </div>

                <p className="text-[11px] text-[#667780]">{aiResult.disclaimer}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Saved Estimates History */}
      <Card className="mt-6 space-y-4">
        <h2 className="text-base font-bold text-[#172B3A]">
          {t('cost.savedEstimates')} ({savedEstimates.length})
        </h2>
        {savedEstimates.length === 0 ? (
          <p className="text-xs text-[#667780]">
            No saved estimates yet. Use Custom Estimate to create, save, edit, and export PDF estimates.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {savedEstimates.map((est) => (
              <div key={est.id} className="rounded-2xl border border-[#E4EBED] bg-[#F8FBFA] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#172B3A]">{est.serviceName}</p>
                    <p className="text-xs text-[#667780]">
                      {est.city} • {est.category} • {est.items.length} item(s)
                    </p>
                  </div>
                  <StatusBadge status={est.estimateStatus} />
                </div>
                <p className="mt-2 text-lg font-bold text-[#0AA58F] tabular-nums">
                  {formatINR(est.outOfPocketEstimate)}
                  <span className="ml-1.5 text-[11px] font-normal text-[#667780]">out-of-pocket</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => loadIntoBuilder(est, false)}>
                    <Edit3 className="h-3 w-3" /> Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => loadIntoBuilder(est, true)}>
                    <Copy className="h-3 w-3" /> Duplicate
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void downloadPdf(est.id)}>
                    <Download className="h-3 w-3" /> PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void shareEstimate(est)}>
                    <Share2 className="h-3 w-3" /> Share
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => deleteMutation.mutate(est.id)}>
                    <Trash2 className="h-3 w-3 text-[#DC2626]" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </PatientLayout>
  );
}
