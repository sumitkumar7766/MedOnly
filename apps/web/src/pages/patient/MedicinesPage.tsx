import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  Pill,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { MedicineFacets, MedicineProductSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  GlassDrawer,
  PageHeader,
  ProvenanceBadge,
  formatINR,
} from '../../components/ui';

interface MedicinesListResponse {
  items: MedicineProductSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface SavedMedicineRow {
  id: string;
  medicineId: string;
  medicine: MedicineProductSummary | null;
  createdAt: string;
}

export function formatMedicineUnitPrice(pricePerUnit: number | null, currency = 'INR', unit?: string): string {
  if (pricePerUnit === null || !Number.isFinite(pricePerUnit)) return 'Not available';
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(pricePerUnit);
  return unit ? `${formatted} / ${unit}` : formatted;
}

export function formatMedicineDate(iso: string | undefined | null): string {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not available';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function MedicinesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dosageFormFilter, setDosageFormFilter] = useState('');
  const [strengthFilter, setStrengthFilter] = useState('');
  const [manufacturerFilter, setManufacturerFilter] = useState('');
  const [dataTypeFilter, setDataTypeFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('name_asc');
  const [page, setPage] = useState(1);

  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const facetsQuery = useQuery({
    queryKey: ['medicines', 'facets'],
    queryFn: () => apiRequest<MedicineFacets>('/medicines/facets'),
    staleTime: 60_000,
  });

  const savedQuery = useQuery({
    queryKey: ['saved-medicines'],
    queryFn: () => apiRequest<{ items: SavedMedicineRow[] }>('/patient/saved-medicines'),
  });

  const savedMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const row of savedQuery.data?.items ?? []) {
      m.set(row.medicineId, row.id);
    }
    return m;
  }, [savedQuery.data]);

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    if (debouncedQuery) p.set('q', debouncedQuery);
    if (typeFilter) p.set('type', typeFilter);
    if (categoryFilter) p.set('category', categoryFilter);
    if (dosageFormFilter) p.set('dosageForm', dosageFormFilter);
    if (strengthFilter) p.set('strength', strengthFilter.split(' ')[0]);
    if (manufacturerFilter) p.set('manufacturer', manufacturerFilter);
    if (dataTypeFilter) p.set('dataType', dataTypeFilter);
    if (minPrice.trim()) p.set('minPrice', minPrice.trim());
    if (maxPrice.trim()) p.set('maxPrice', maxPrice.trim());
    if (sort) p.set('sort', sort);
    p.set('page', String(page));
    p.set('limit', '12');
    return p.toString();
  }, [
    debouncedQuery,
    typeFilter,
    categoryFilter,
    dosageFormFilter,
    strengthFilter,
    manufacturerFilter,
    dataTypeFilter,
    minPrice,
    maxPrice,
    sort,
    page,
  ]);

  const listQuery = useQuery({
    queryKey: ['medicines', 'list', queryParams],
    queryFn: () => apiRequest<MedicinesListResponse>(`/medicines?${queryParams}`),
  });

  const suggestionsQuery = useQuery({
    queryKey: ['medicines', 'suggestions', debouncedQuery],
    queryFn: () =>
      apiRequest<MedicinesListResponse>(
        `/medicines/search?q=${encodeURIComponent(debouncedQuery)}&limit=6`,
      ),
    enabled: debouncedQuery.length >= 2 && showSuggestions,
  });

  const toggleSaveMutation = useMutation({
    mutationFn: async (medicineId: string) => {
      const existingSavedId = savedMap.get(medicineId);
      if (existingSavedId) {
        return apiRequest(`/patient/saved-medicines/${existingSavedId}`, { method: 'DELETE' });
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

  const clearFilters = () => {
    setTypeFilter('');
    setCategoryFilter('');
    setDosageFormFilter('');
    setStrengthFilter('');
    setManufacturerFilter('');
    setDataTypeFilter('');
    setMinPrice('');
    setMaxPrice('');
    setSort('name_asc');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    typeFilter ||
      categoryFilter ||
      dosageFormFilter ||
      strengthFilter ||
      manufacturerFilter ||
      dataTypeFilter ||
      minPrice ||
      maxPrice,
  );

  const items = listQuery.data?.items ?? [];
  const pagination = listQuery.data?.pagination ?? { page: 1, limit: 12, total: 0, totalPages: 1 };
  const facets = facetsQuery.data;

  const filterPanel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-[#172B3A]">
          <Filter className="h-4 w-4 text-[#0AA58F]" />
          {t('medicines.filters')}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-[#0AA58F] hover:underline cursor-pointer"
          >
            {t('common.clearFilters')}
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#667780]">{t('medicines.type')}</label>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs text-[#182B35]"
        >
          <option value="">{t('common.all')}</option>
          <option value="GENERIC">{t('medicines.generic')}</option>
          <option value="BRAND">{t('medicines.brand')}</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#667780]">{t('medicines.category')}</label>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs text-[#182B35]"
        >
          <option value="">{t('common.all')}</option>
          {(facets?.categories ?? []).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#667780]">{t('medicines.dosageForm')}</label>
        <select
          value={dosageFormFilter}
          onChange={(e) => {
            setDosageFormFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs text-[#182B35]"
        >
          <option value="">{t('common.all')}</option>
          {(facets?.dosageForms ?? []).map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#667780]">{t('medicines.strength')}</label>
        <select
          value={strengthFilter}
          onChange={(e) => {
            setStrengthFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs text-[#182B35]"
        >
          <option value="">{t('common.all')}</option>
          {(facets?.strengths ?? []).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#667780]">{t('medicines.manufacturer')}</label>
        <select
          value={manufacturerFilter}
          onChange={(e) => {
            setManufacturerFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs text-[#182B35]"
        >
          <option value="">{t('common.all')}</option>
          {(facets?.manufacturers ?? []).map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#667780]">{t('medicines.dataType')}</label>
        <select
          value={dataTypeFilter}
          onChange={(e) => {
            setDataTypeFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-3 py-2 text-xs text-[#182B35]"
        >
          <option value="">{t('common.all')}</option>
          <option value="VERIFIED">{t('medicines.verifiedOnly')}</option>
          <option value="DEMO">{t('medicines.demoData')}</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#667780]">{t('medicines.priceRange')}</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Min"
            className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Max"
            className="w-full rounded-xl border border-[#172B3A]/10 bg-white px-2.5 py-2 text-xs"
          />
        </div>
      </div>
    </div>
  );

  return (
    <PatientLayout>
      <PageHeader
        eyebrow={t('nav.medicineOptimizer')}
        title={t('medicines.title')}
        subtitle={t('medicines.subtitle')}
      />

      {/* Medical safety & demo notice */}
      <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#F2A34A]/35 bg-[#FEF4E4]/75 px-4 py-3 text-xs text-[#9A6012]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{t('medicines.safetyNote')}</p>
      </div>

      {/* Top Search & Sort Bar */}
      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div ref={searchBoxRef} className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#899AA3]" />
            <input
              value={rawQuery}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setRawQuery(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder={t('medicines.searchPlaceholder')}
              aria-label={t('medicines.searchPlaceholder')}
              className="w-full rounded-2xl border border-[#172B3A]/10 bg-white py-2.5 pl-10 pr-10 text-sm text-[#182B35] focus:border-[#0AA58F] focus:outline-none focus:ring-2 focus:ring-[#0AA58F]/15"
            />
            {rawQuery && (
              <button
                type="button"
                onClick={() => {
                  setRawQuery('');
                  setDebouncedQuery('');
                  setShowSuggestions(false);
                }}
                aria-label={t('medicines.clearSearch')}
                className="absolute right-3 top-2.5 rounded-full p-1 text-[#667780] hover:bg-[#F1F6F6] hover:text-[#172B3A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Suggestions dropdown */}
            {showSuggestions &&
              debouncedQuery.length >= 2 &&
              (suggestionsQuery.data?.items?.length ?? 0) > 0 && (
                <div className="absolute left-0 right-0 top-12 z-30 rounded-2xl border border-[#172B3A]/10 bg-white p-1.5 shadow-xl">
                  {suggestionsQuery.data!.items.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setShowSuggestions(false);
                        navigate(`/patient/medicines/${s.id}`);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs hover:bg-[#EFFAF6] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#172B3A]">{s.brandName}</p>
                        <p className="truncate text-[#667780]">
                          {s.genericName} • {s.activeIngredients.map((i) => `${i.strength} ${i.unit}`).join(' + ')} • {s.dosageForm}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold text-[#0AA58F]">
                        {formatINR(s.price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sort}
              aria-label={t('medicines.sortBy')}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="rounded-2xl border border-[#172B3A]/10 bg-white px-3.5 py-2.5 text-xs font-medium text-[#182B35]"
            >
              <option value="name_asc">{t('medicines.sortNameAsc')}</option>
              <option value="price_asc">{t('medicines.sortPriceAsc')}</option>
              <option value="price_desc">{t('medicines.sortPriceDesc')}</option>
              <option value="updated_desc">{t('medicines.sortUpdatedDesc')}</option>
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setFilterDrawerOpen(true)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {t('medicines.filters')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Main layout: Desktop Filter Sidebar + Results Grid */}
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <Card className="sticky top-24 p-4">{filterPanel}</Card>
        </aside>

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#667780]">
            <span>
              {listQuery.isFetching && (
                <Loader2 className="mr-1.5 inline h-3.5 w-3.5 animate-spin text-[#0AA58F]" />
              )}
              {pagination.total} {pagination.total === 1 ? 'medicine' : 'medicines'}
            </span>
            {items.some((i) => i.isDemo) && (
              <span className="rounded-full bg-[#FEF4E4] px-2.5 py-0.5 text-[11px] font-medium text-[#9A6012]">
                {t('medicines.demoBanner')}
              </span>
            )}
          </div>

          {listQuery.isError ? (
            <ErrorState
              message={
                listQuery.error instanceof Error
                  ? listQuery.error.message
                  : t('medicines.loadError')
              }
            />
          ) : listQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Card key={idx} className="h-56 animate-pulse bg-white/60 p-5">
                  <div className="h-5 w-2/3 rounded bg-[#E4EBED]" />
                  <div className="mt-3 h-3 w-1/2 rounded bg-[#E4EBED]" />
                  <div className="mt-6 h-16 w-full rounded-xl bg-[#F1F6F6]" />
                </Card>
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Pill className="h-5 w-5" />}
              title={t('medicines.noResultsTitle')}
              description={t('medicines.noResultsDesc')}
              action={
                hasActiveFilters || rawQuery ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRawQuery('');
                      setDebouncedQuery('');
                      clearFilters();
                    }}
                  >
                    {t('common.clearFilters')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {items.map((m) => {
                  const isSaved = savedMap.has(m.id);
                  const ingredientText =
                    m.activeIngredients.length > 0
                      ? m.activeIngredients.map((i) => `${i.name} ${i.strength} ${i.unit}`).join(' + ')
                      : t('medicines.notAvailable');
                  const strengthText =
                    m.activeIngredients.length > 0
                      ? m.activeIngredients.map((i) => `${i.strength} ${i.unit}`).join(' + ')
                      : t('medicines.notAvailable');

                  return (
                    <Card key={m.id} hoverable className="flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone={m.isGeneric ? 'success' : 'info'}>
                                {m.isGeneric ? t('medicines.generic') : t('medicines.brand')}
                              </Badge>
                              {m.category && <Badge tone="neutral">{m.category}</Badge>}
                              {m.isCombination && <Badge tone="warning">Combination</Badge>}
                            </div>
                            <Link
                              to={`/patient/medicines/${m.id}`}
                              className="mt-2 block text-base font-bold text-[#172B3A] hover:text-[#0AA58F]"
                            >
                              {m.brandName}
                            </Link>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <ProvenanceBadge status={m.provenance?.verificationStatus} />
                            <button
                              type="button"
                              aria-label={isSaved ? t('medicines.removeSaved') : t('medicines.saveMedicine')}
                              onClick={() => toggleSaveMutation.mutate(m.id)}
                              className="rounded-xl p-1.5 text-[#667780] hover:bg-[#EFFAF6] hover:text-[#0AA58F] cursor-pointer"
                            >
                              {isSaved ? (
                                <BookmarkCheck className="h-4 w-4 text-[#0AA58F]" />
                              ) : (
                                <Bookmark className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-2xl bg-[#F8FBFA] p-3 text-xs">
                          <div>
                            <dt className="text-[#89969D]">{t('medicines.activeIngredient')}</dt>
                            <dd className="font-medium text-[#182B35]">{ingredientText}</dd>
                          </div>
                          <div>
                            <dt className="text-[#89969D]">{t('medicines.strength')}</dt>
                            <dd className="font-medium text-[#182B35]">{strengthText}</dd>
                          </div>
                          <div>
                            <dt className="text-[#89969D]">{t('medicines.dosageForm')}</dt>
                            <dd className="font-medium text-[#182B35]">{m.dosageForm || t('medicines.notAvailable')}</dd>
                          </div>
                          <div>
                            <dt className="text-[#89969D]">{t('medicines.route')}</dt>
                            <dd className="font-medium text-[#182B35]">{m.route || t('medicines.notAvailable')}</dd>
                          </div>
                          <div>
                            <dt className="text-[#89969D]">{t('medicines.releaseType')}</dt>
                            <dd className="font-medium text-[#182B35]">{m.releaseType || t('medicines.notAvailable')}</dd>
                          </div>
                          <div>
                            <dt className="text-[#89969D]">{t('medicines.packSize')}</dt>
                            <dd className="font-medium text-[#182B35]">
                              {m.packSize} {m.packUnit}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                          <div>
                            <p className="text-lg font-bold text-[#0AA58F]">
                              {m.price !== null ? formatINR(m.price) : t('medicines.notAvailable')}
                            </p>
                            <p className="text-[11px] text-[#667780]">
                              {t('medicines.pricePerUnit')}:{' '}
                              {formatMedicineUnitPrice(m.pricePerUnit, m.currency, m.packUnit)}
                            </p>
                          </div>
                          <div className="text-right text-[11px] text-[#89969D]">
                            <p className="truncate max-w-[180px]" title={m.dataSource}>
                              {m.dataSource || t('medicines.notAvailable')}
                            </p>
                            <p>{t('medicines.lastUpdated')}: {formatMedicineDate(m.lastUpdatedAt)}</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="flex-1"
                          onClick={() => navigate(`/patient/medicines/${m.id}/compare`)}
                        >
                          {t('medicines.compareButton')}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/patient/medicines/${m.id}`)}
                        >
                          {t('medicines.viewDetails')}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#172B3A]/10 bg-white/80 px-4 py-3 text-xs">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    {t('medicines.previousPage')}
                  </Button>
                  <span className="font-medium text-[#667780]">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  >
                    {t('medicines.nextPage')}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <GlassDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title={t('medicines.filters')}
      >
        {filterPanel}
        <div className="mt-5">
          <Button className="w-full" onClick={() => setFilterDrawerOpen(false)}>
            Apply
          </Button>
        </div>
      </GlassDrawer>
    </PatientLayout>
  );
}
