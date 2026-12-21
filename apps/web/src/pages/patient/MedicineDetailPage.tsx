import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  ShieldAlert,
  Store,
  TrendingDown,
} from 'lucide-react';
import type {
  EquivalenceStatus,
  MedicineComparisonResult,
  MedicinePriceHistoryPoint,
  MedicineProductSummary,
  PharmacyPriceSummary,
} from '@medonly/shared-types';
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
import { formatMedicineDate, formatMedicineUnitPrice } from './MedicinesPage';

interface SavedMedicineRow {
  id: string;
  medicineId: string;
}

interface PricesResponse {
  medicineId: string;
  brandName: string;
  packSize: number;
  packUnit: string;
  items: PharmacyPriceSummary[];
  livePharmacyAvailable: boolean;
  message: string | null;
}

interface PriceHistoryResponse {
  medicineId: string;
  currency: string;
  points: MedicinePriceHistoryPoint[];
  hasHistoricalData: boolean;
}

function EquivalenceBadge({ status }: { status: EquivalenceStatus }) {
  const { t } = useTranslation();
  switch (status) {
    case 'EXACT_EQUIVALENT':
      return <Badge tone="success">{t('medicines.exactEquivalent')}</Badge>;
    case 'REQUIRES_PHARMACIST_REVIEW':
      return <Badge tone="warning">{t('medicines.pharmacistReview')}</Badge>;
    case 'INSUFFICIENT_DATA':
      return <Badge tone="neutral">{t('medicines.insufficientData')}</Badge>;
    case 'NOT_EQUIVALENT':
    default:
      return <Badge tone="danger">{t('medicines.notEquivalent')}</Badge>;
  }
}

export function MedicineDetailPage() {
  const { medicineId = '' } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [priceSort, setPriceSort] = useState('price_asc');

  const medQuery = useQuery({
    queryKey: ['medicine', medicineId],
    queryFn: () => apiRequest<{ product: MedicineProductSummary }>(`/medicines/${medicineId}`),
    enabled: Boolean(medicineId),
  });

  const pricesQuery = useQuery({
    queryKey: ['medicine', medicineId, 'prices', priceSort],
    queryFn: () =>
      apiRequest<PricesResponse>(`/medicines/${medicineId}/prices?sort=${priceSort}`),
    enabled: Boolean(medicineId),
  });

  const historyQuery = useQuery({
    queryKey: ['medicine', medicineId, 'price-history'],
    queryFn: () => apiRequest<PriceHistoryResponse>(`/medicines/${medicineId}/price-history`),
    enabled: Boolean(medicineId),
  });

  const savedQuery = useQuery({
    queryKey: ['saved-medicines'],
    queryFn: () => apiRequest<{ items: SavedMedicineRow[] }>('/patient/saved-medicines'),
  });

  const savedRow = (savedQuery.data?.items ?? []).find((s) => s.medicineId === medicineId);

  const toggleSaveMutation = useMutation({
    mutationFn: async () => {
      if (savedRow) {
        return apiRequest(`/patient/saved-medicines/${savedRow.id}`, { method: 'DELETE' });
      }
      return apiRequest('/patient/saved-medicines', {
        method: 'POST',
        body: JSON.stringify({ medicineId }),
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['saved-medicines'] });
      void qc.invalidateQueries({ queryKey: ['saved-items'] });
    },
  });

  if (medQuery.isLoading) {
    return (
      <PatientLayout>
        <LoadingState />
      </PatientLayout>
    );
  }

  if (medQuery.isError || !medQuery.data?.product) {
    return (
      <PatientLayout>
        <ErrorState
          message={
            medQuery.error instanceof Error ? medQuery.error.message : t('medicines.loadError')
          }
        />
      </PatientLayout>
    );
  }

  const m = medQuery.data.product;
  const prices = pricesQuery.data;
  const history = historyQuery.data;

  return (
    <PatientLayout>
      <div className="mb-3">
        <Link
          to="/patient/medicines"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0AA58F] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('common.back')} to {t('medicines.title')}
        </Link>
      </div>

      <PageHeader
        eyebrow={m.category || t('nav.medicineOptimizer')}
        title={m.brandName}
        subtitle={`${m.genericName} • ${m.dosageForm} • ${m.route} • ${m.releaseType}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              loading={toggleSaveMutation.isPending}
              onClick={() => toggleSaveMutation.mutate()}
            >
              {savedRow ? (
                <>
                  <BookmarkCheck className="h-4 w-4 text-[#0AA58F]" />
                  {t('medicines.savedMedicine')}
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" />
                  {t('medicines.saveMedicine')}
                </>
              )}
            </Button>
            <Button
              size="sm"
              onClick={() => navigate(`/patient/medicines/${m.id}/compare`)}
            >
              {t('medicines.compareButton')}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#F2A34A]/35 bg-[#FEF4E4]/75 px-4 py-3 text-xs text-[#9A6012]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{t('medicines.safetyNote')}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={m.isGeneric ? 'success' : 'info'}>
                {m.isGeneric ? t('medicines.generic') : t('medicines.brand')}
              </Badge>
              {m.isCombination && <Badge tone="warning">Combination</Badge>}
              {m.narrowTherapeuticIndex && <Badge tone="danger">Narrow Therapeutic Index</Badge>}
            </div>
            <ProvenanceBadge status={m.provenance?.verificationStatus} />
          </div>

          {m.description && <p className="text-sm text-[#667780]">{m.description}</p>}

          <dl className="grid gap-3 rounded-2xl bg-[#F8FBFA] p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#89969D]">{t('medicines.composition')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">
                {m.activeIngredients.map((i) => `${i.name} ${i.strength} ${i.unit}`).join(' + ') ||
                  t('medicines.notAvailable')}
              </dd>
            </div>
            <div>
              <dt className="text-[#89969D]">{t('medicines.dosageForm')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">{m.dosageForm}</dd>
            </div>
            <div>
              <dt className="text-[#89969D]">{t('medicines.route')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">{m.route}</dd>
            </div>
            <div>
              <dt className="text-[#89969D]">{t('medicines.releaseType')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">{m.releaseType}</dd>
            </div>
            <div>
              <dt className="text-[#89969D]">{t('medicines.manufacturer')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">{m.manufacturer}</dd>
            </div>
            <div>
              <dt className="text-[#89969D]">{t('medicines.packSize')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">
                {m.packSize} {m.packUnit}
              </dd>
            </div>
            <div>
              <dt className="text-[#89969D]">{t('medicines.dataSource')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">{m.dataSource}</dd>
            </div>
            <div>
              <dt className="text-[#89969D]">{t('medicines.lastUpdated')}</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">
                {formatMedicineDate(m.lastUpdatedAt)}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#89969D]">
            {t('medicines.price')}
          </p>
          <p className="text-3xl font-bold text-[#0AA58F]">
            {m.price !== null ? formatINR(m.price) : t('medicines.notAvailable')}
          </p>
          <p className="text-xs text-[#667780]">
            {t('medicines.packSize')}: {m.packSize} {m.packUnit}
          </p>
          <p className="text-xs text-[#667780]">
            {t('medicines.pricePerUnit')}:{' '}
            <span className="font-semibold text-[#172B3A]">
              {formatMedicineUnitPrice(m.pricePerUnit, m.currency, m.packUnit)}
            </span>
          </p>
          {m.isDemo && (
            <div className="rounded-xl border border-[#F2A34A]/35 bg-[#FEF4E4]/75 p-2.5 text-[11px] font-medium text-[#9A6012]">
              {t('medicines.demoBanner')}
            </div>
          )}
          <Button
            className="w-full"
            onClick={() => navigate(`/patient/medicines/${m.id}/compare`)}
          >
            {t('medicines.compareButton')}
          </Button>
        </Card>
      </div>

      {/* Pharmacy Prices Section */}
      <Card className="mt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#172B3A]">
            <Store className="h-4 w-4 text-[#0AA58F]" />
            {t('medicines.pharmacyTitle')}
          </h2>
          <select
            value={priceSort}
            onChange={(e) => setPriceSort(e.target.value)}
            className="rounded-xl border border-[#172B3A]/10 bg-white px-3 py-1.5 text-xs"
          >
            <option value="price_asc">{t('medicines.sortPriceAsc')}</option>
            <option value="price_desc">{t('medicines.sortPriceDesc')}</option>
            <option value="name_asc">Pharmacy: A to Z</option>
            <option value="updated_desc">{t('medicines.sortUpdatedDesc')}</option>
          </select>
        </div>

        {!prices?.livePharmacyAvailable && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#3675B9]/25 bg-[#F1F7FF] px-3.5 py-2.5 text-xs text-[#2B5D93]">
            <Info className="h-4 w-4 shrink-0" />
            <span>{t('medicines.livePharmacyUnavailable')}</span>
          </div>
        )}

        {(prices?.items ?? []).length === 0 ? (
          <p className="text-xs text-[#667780]">{t('medicines.notAvailable')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4EBED] text-[#667780]">
                  <th className="py-2 pr-3 font-semibold">Pharmacy</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.packSize')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.mrp')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.sellingPrice')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.pricePerUnit')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.availability')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.dataType')}</th>
                  <th className="py-2 font-semibold">{t('medicines.lastUpdated')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {prices!.items.map((pp) => (
                  <tr key={pp.id}>
                    <td className="py-3 pr-3 font-medium text-[#172B3A]">
                      <div>{pp.pharmacyName}</div>
                      {pp.purchaseUrl && (
                        <a
                          href={pp.purchaseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#0AA58F] hover:underline"
                        >
                          Provider link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                    <td className="py-3 pr-3">{pp.packSize} {pp.packUnit}</td>
                    <td className="py-3 pr-3">{pp.mrp !== null ? formatINR(pp.mrp) : t('medicines.notAvailable')}</td>
                    <td className="py-3 pr-3 font-semibold text-[#0AA58F]">
                      {pp.sellingPrice !== null ? formatINR(pp.sellingPrice) : t('medicines.notAvailable')}
                      {pp.discountPercent !== null && pp.discountPercent > 0 && (
                        <span className="ml-1.5 text-[10px] text-[#1A7A50]">
                          (-{pp.discountPercent}%)
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3">{formatMedicineUnitPrice(pp.pricePerUnit, pp.currency, pp.packUnit)}</td>
                    <td className="py-3 pr-3">{pp.availability === 'UNAVAILABLE' ? t('medicines.notAvailable') : pp.availability}</td>
                    <td className="py-3 pr-3">
                      <Badge tone={pp.isVerified && !pp.isDemo ? 'success' : 'warning'}>
                        {pp.isVerified && !pp.isDemo ? t('common.verified') : t('medicines.demoData')}
                      </Badge>
                    </td>
                    <td className="py-3 text-[#667780]">{formatMedicineDate(pp.lastUpdatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Price History Section */}
      <Card className="mt-5 space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#172B3A]">
          <History className="h-4 w-4 text-[#0AA58F]" />
          {t('medicines.priceHistoryTitle')}
        </h2>
        {!history?.hasHistoricalData ? (
          <p className="text-xs text-[#667780]">{t('medicines.noPriceHistory')}</p>
        ) : (
          <div className="divide-y divide-[#E4EBED] text-xs">
            {history.points.map((pt, idx) => (
              <div key={idx} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium text-[#172B3A]">{formatMedicineDate(pt.recordedAt)}</p>
                  <p className="text-[#667780]">{pt.source}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-[#0AA58F]">
                    {pt.sellingPrice !== null ? formatINR(pt.sellingPrice) : t('medicines.notAvailable')}
                  </p>
                  <p className="text-[11px] text-[#89969D]">
                    {formatMedicineUnitPrice(pt.pricePerUnit, history.currency, pt.packUnit)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </PatientLayout>
  );
}

export function MedicineComparePage() {
  const { medicineId = '' } = useParams();
  const { t } = useTranslation();

  const compareQuery = useQuery({
    queryKey: ['medicine', medicineId, 'compare'],
    queryFn: () => apiRequest<MedicineComparisonResult>(`/medicines/${medicineId}/compare`),
    enabled: Boolean(medicineId),
  });

  if (compareQuery.isLoading) {
    return (
      <PatientLayout>
        <LoadingState />
      </PatientLayout>
    );
  }

  if (compareQuery.isError || !compareQuery.data) {
    return (
      <PatientLayout>
        <ErrorState
          message={
            compareQuery.error instanceof Error
              ? compareQuery.error.message
              : t('medicines.loadError')
          }
        />
      </PatientLayout>
    );
  }

  const data = compareQuery.data;
  const ref = data.referenceProduct;
  const opt = data.optimization;

  return (
    <PatientLayout>
      <div className="mb-3">
        <Link
          to="/patient/medicines"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0AA58F] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('common.back')} to {t('medicines.title')}
        </Link>
      </div>

      <PageHeader
        eyebrow={t('nav.medicineOptimizer')}
        title={t('medicines.comparisonTitle')}
        subtitle={`${ref.brandName} — ${ref.genericName}`}
      />

      {/* Safety Warnings & Disclaimer */}
      <Card className="mb-5 space-y-2 border-[#F2A34A]/40 bg-[#FEF4E4]/75 p-4 text-xs text-[#9A6012]">
        <div className="flex items-start gap-2 font-semibold">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{data.disclaimer}</p>
        </div>
        {data.safetyWarnings.map((w, i) => (
          <p key={i} className="pl-6">• {w}</p>
        ))}
      </Card>

      {/* Price Optimization Summary */}
      {opt && (
        <Card className="mb-5 border-[#0AA58F]/30 bg-[#EFFAF6]/70">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B3A]">
                <TrendingDown className="h-4 w-4 text-[#0AA58F]" />
                {t('medicines.savingsTitle')}
              </h2>
              <p className="mt-1 max-w-2xl text-xs text-[#667780]">{opt.note}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 text-right sm:grid-cols-3">
              <div>
                <p className="text-[11px] text-[#667780]">Lowest ({opt.referencePackSize} {opt.packUnit})</p>
                <p className="text-base font-bold text-[#0AA58F]">
                  {opt.lowestNormalizedPackPrice !== null
                    ? formatINR(opt.lowestNormalizedPackPrice)
                    : t('medicines.notAvailable')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#667780]">Highest ({opt.referencePackSize} {opt.packUnit})</p>
                <p className="text-base font-bold text-[#172B3A]">
                  {opt.highestNormalizedPackPrice !== null
                    ? formatINR(opt.highestNormalizedPackPrice)
                    : t('medicines.notAvailable')}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[11px] text-[#667780]">Max Difference</p>
                <p className="text-base font-bold text-[#1A7A50]">
                  {opt.maxSavingsAmount !== null && opt.maxSavingsPercent !== null
                    ? `${formatINR(opt.maxSavingsAmount)} (${opt.maxSavingsPercent}%)`
                    : t('medicines.notAvailable')}
                </p>
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-[#9A6012]">
            {t('medicines.savingsDisclaimer')}
          </p>
        </Card>
      )}

      {/* Selected Medicine Summary */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#89969D]">
              {t('medicines.selectedMedicine')}
            </p>
            <h3 className="mt-0.5 text-lg font-bold text-[#172B3A]">{ref.brandName}</h3>
            <p className="text-xs text-[#667780]">
              {ref.genericName} • {ref.activeIngredients.map((i) => `${i.name} ${i.strength} ${i.unit}`).join(' + ')} • {ref.dosageForm} • {ref.route} • {ref.releaseType}
            </p>
          </div>
          <div className="text-right">
            <ProvenanceBadge status={ref.provenance?.verificationStatus} />
            <p className="mt-1 text-lg font-bold text-[#0AA58F]">
              {ref.price !== null ? formatINR(ref.price) : t('medicines.notAvailable')}
            </p>
            <p className="text-[11px] text-[#667780]">
              {formatMedicineUnitPrice(ref.pricePerUnit, ref.currency, ref.packUnit)} ({ref.packSize} {ref.packUnit})
            </p>
          </div>
        </div>
      </Card>

      {/* Equivalent Formulations Comparison Table */}
      <h2 className="mb-3 text-base font-bold text-[#172B3A]">
        {t('medicines.equivalentFormulations')} ({data.alternatives.length})
      </h2>

      {data.alternatives.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title={t('medicines.noEquivalentsTitle')}
          description={t('medicines.noEquivalentsDesc')}
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#F8FBFA] text-[#667780]">
              <tr className="border-b border-[#E4EBED]">
                <th className="p-3.5 font-semibold">Factor</th>
                <th className="p-3.5 font-semibold text-[#172B3A]">{ref.brandName} (Selected)</th>
                {data.alternatives.map((alt) => (
                  <th key={alt.product.id} className="p-3.5 font-semibold text-[#087B70]">
                    <Link to={`/patient/medicines/${alt.product.id}`} className="hover:underline">
                      {alt.product.brandName}
                    </Link>
                    <div className="mt-1">
                      <EquivalenceBadge status={alt.equivalenceStatus} />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EBED]">
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.activeIngredient')}</td>
                <td className="p-3.5">{ref.activeIngredients.map((i) => i.name).join(' + ')}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">
                    {alt.product.activeIngredients.map((i) => i.name).join(' + ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.strength')}</td>
                <td className="p-3.5">{ref.activeIngredients.map((i) => `${i.strength} ${i.unit}`).join(' + ')}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">
                    {alt.product.activeIngredients.map((i) => `${i.strength} ${i.unit}`).join(' + ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.dosageForm')}</td>
                <td className="p-3.5">{ref.dosageForm}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">{alt.product.dosageForm}</td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.route')}</td>
                <td className="p-3.5">{ref.route}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">{alt.product.route}</td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.releaseType')}</td>
                <td className="p-3.5">{ref.releaseType}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">{alt.product.releaseType}</td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.packSize')}</td>
                <td className="p-3.5">{ref.packSize} {ref.packUnit}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">
                    {alt.product.packSize} {alt.product.packUnit}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.price')}</td>
                <td className="p-3.5 font-semibold">{ref.price !== null ? formatINR(ref.price) : t('medicines.notAvailable')}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">
                    <span className="font-bold text-[#0AA58F]">
                      {alt.product.price !== null ? formatINR(alt.product.price) : t('medicines.notAvailable')}
                    </span>
                    {alt.potentialSavingsPercent !== null && alt.potentialSavingsPercent > 0 && (
                      <div className="text-[11px] font-medium text-[#1A7A50]">
                        {alt.potentialSavingsPercent}% lower per unit
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.pricePerUnit')}</td>
                <td className="p-3.5">{formatMedicineUnitPrice(ref.pricePerUnit, ref.currency, ref.packUnit)}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">
                    {formatMedicineUnitPrice(alt.perUnitPrice, alt.product.currency, alt.product.packUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.manufacturer')}</td>
                <td className="p-3.5">{ref.manufacturer}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">{alt.product.manufacturer}</td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.dataSource')}</td>
                <td className="p-3.5">{ref.dataSource}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">
                    <div>{alt.product.dataSource}</div>
                    <ProvenanceBadge status={alt.product.provenance?.verificationStatus} />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-[#667780]">{t('medicines.lastUpdated')}</td>
                <td className="p-3.5">{formatMedicineDate(ref.lastUpdatedAt)}</td>
                {data.alternatives.map((alt) => (
                  <td key={alt.product.id} className="p-3.5">
                    {formatMedicineDate(alt.product.lastUpdatedAt)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </Card>
      )}

      {/* Rejected / Non-Equivalent Formulations */}
      {(data.rejectedCandidates ?? []).length > 0 && (
        <Card className="mt-5 space-y-2.5">
          <h3 className="text-sm font-bold text-[#172B3A]">
            {t('medicines.rejectedTitle')} ({data.rejectedCandidates!.length})
          </h3>
          <ul className="space-y-2 text-xs">
            {data.rejectedCandidates!.map((r) => (
              <li
                key={r.productId}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-[#F8FBFA] p-3"
              >
                <div>
                  <p className="font-semibold text-[#172B3A]">{r.brandName}</p>
                  <p className="mt-0.5 text-[#667780]">{r.reasons.join(' ')}</p>
                </div>
                <EquivalenceBadge status={r.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Pharmacy Price Comparison */}
      <Card className="mt-5 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#172B3A]">
          <Store className="h-4 w-4 text-[#0AA58F]" />
          {t('medicines.pharmacyTitle')}
        </h3>
        {!data.livePharmacyAvailable && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#3675B9]/25 bg-[#F1F7FF] px-3.5 py-2.5 text-xs text-[#2B5D93]">
            <Info className="h-4 w-4 shrink-0" />
            <span>{t('medicines.livePharmacyUnavailable')}</span>
          </div>
        )}
        {(data.pharmacyPrices ?? []).length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4EBED] text-[#667780]">
                  <th className="py-2 pr-3 font-semibold">Pharmacy</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.packSize')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.sellingPrice')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.pricePerUnit')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('medicines.dataType')}</th>
                  <th className="py-2 font-semibold">{t('medicines.lastUpdated')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {data.pharmacyPrices!.map((pp) => (
                  <tr key={pp.id}>
                    <td className="py-2.5 pr-3 font-medium text-[#172B3A]">{pp.pharmacyName}</td>
                    <td className="py-2.5 pr-3">{pp.packSize} {pp.packUnit}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#0AA58F]">
                      {pp.sellingPrice !== null ? formatINR(pp.sellingPrice) : t('medicines.notAvailable')}
                    </td>
                    <td className="py-2.5 pr-3">{formatMedicineUnitPrice(pp.pricePerUnit, pp.currency, pp.packUnit)}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={pp.isVerified && !pp.isDemo ? 'success' : 'warning'}>
                        {pp.isVerified && !pp.isDemo ? t('common.verified') : t('medicines.demoData')}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-[#667780]">{formatMedicineDate(pp.lastUpdatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </PatientLayout>
  );
}
