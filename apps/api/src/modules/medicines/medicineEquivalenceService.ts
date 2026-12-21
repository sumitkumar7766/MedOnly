import type {
  EquivalenceStatus,
  MedicineEquivalenceEvaluation,
  MedicineIngredient,
  MedicinePriceOptimization,
  MedicineProductSummary,
} from '@medonly/shared-types';
import type { IMedicineProduct } from '../../models/Medicine.model';

export const MEDICINE_DISCLAIMER =
  'Price comparisons are strictly informational. Do not switch prescribed medicines or formulations without consulting your doctor or pharmacist.';

export const DEMO_PHARMACY_NOTICE =
  'ILLUSTRATIVE DEMO — Not a real pharmacy offer.';

/**
 * Normalize unit strings so minor casing/spacing differences (e.g., "MG", "mg", "Tablets")
 * do not produce false mismatches while still strictly separating mg vs mcg vs g vs IU.
 */
export function normalizeUnit(unit: string | undefined | null): string {
  if (!unit) return '';
  const cleaned = unit.trim().toLowerCase().replace(/\./g, '');
  const map: Record<string, string> = {
    tablet: 'tablet',
    tablets: 'tablet',
    tab: 'tablet',
    tabs: 'tablet',
    capsule: 'capsule',
    capsules: 'capsule',
    cap: 'capsule',
    caps: 'capsule',
    sachet: 'sachet',
    sachets: 'sachet',
    unit: 'unit',
    units: 'unit',
    ml: 'ml',
    l: 'l',
    mg: 'mg',
    mcg: 'mcg',
    'µg': 'mcg',
    ug: 'mcg',
    g: 'g',
    gm: 'g',
    iu: 'iu',
  };
  return map[cleaned] ?? cleaned;
}

export function normalizePackUnit(unit: string | undefined | null, dosageForm?: string): string {
  const u = normalizeUnit(unit);
  if (u === 'unit' && dosageForm) {
    const f = normalizeUnit(dosageForm);
    if (f === 'tablet' || f === 'capsule') return f;
  }
  return u;
}

export function normalizeStrength(strength: string | undefined | null): string {
  if (!strength) return '';
  const trimmed = strength.trim().toLowerCase().replace(/\s+/g, '');
  const num = Number(trimmed);
  return Number.isFinite(num) ? String(num) : trimmed;
}

export function normalizeReleaseType(releaseType: string | undefined | null): string {
  if (!releaseType) return '';
  const upper = releaseType.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const map: Record<string, string> = {
    IR: 'IMMEDIATE',
    IMMEDIATE: 'IMMEDIATE',
    IMMEDIATE_RELEASE: 'IMMEDIATE',
    ER: 'EXTENDED',
    XR: 'EXTENDED',
    SR: 'EXTENDED',
    EXTENDED: 'EXTENDED',
    EXTENDED_RELEASE: 'EXTENDED',
    SUSTAINED: 'EXTENDED',
    SUSTAINED_RELEASE: 'EXTENDED',
    CR: 'CONTROLLED',
    CONTROLLED: 'CONTROLLED',
    CONTROLLED_RELEASE: 'CONTROLLED',
    DR: 'DELAYED',
    EC: 'DELAYED',
    DELAYED: 'DELAYED',
    DELAYED_RELEASE: 'DELAYED',
    ENTERIC_COATED: 'DELAYED',
  };
  return map[upper] ?? upper;
}

export function normalizeIngredientName(name: string | undefined | null): string {
  if (!name) return '';
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isValidIngredient(ing: MedicineIngredient | undefined | null): boolean {
  return Boolean(
    ing &&
      ing.name &&
      ing.name.trim().length > 0 &&
      ing.strength &&
      ing.strength.trim().length > 0 &&
      ing.unit &&
      ing.unit.trim().length > 0,
  );
}

/**
 * Deterministic canonical signature of a formulation's active ingredient composition.
 * Splits composite "+" names inside a single ingredient entry ONLY if strengths match safely;
 * otherwise preserves exact order-independent sorted tuples.
 */
export function buildIngredientSignature(
  activeIngredients: MedicineIngredient[] | undefined | null,
): string {
  if (!Array.isArray(activeIngredients) || activeIngredients.length === 0) return '';
  return [...activeIngredients]
    .map((i) => {
      const name = normalizeIngredientName(i.name);
      const strength = normalizeStrength(i.strength);
      const unit = normalizeUnit(i.unit);
      return `${name}|${strength}|${unit}`;
    })
    .sort()
    .join('+');
}

export function isGenericProduct(p: Pick<IMedicineProduct, 'isGeneric' | 'brandName' | 'genericName'>): boolean {
  if (typeof p.isGeneric === 'boolean') return p.isGeneric;
  const brand = (p.brandName || '').toLowerCase();
  const generic = (p.genericName || '').toLowerCase();
  return brand.includes('generic') || (generic.length > 0 && brand.startsWith(generic));
}

export function computePerUnitPrice(
  price: number | null | undefined,
  packSize: number | null | undefined,
): number | null {
  if (price === null || price === undefined || !Number.isFinite(price) || price < 0) return null;
  if (packSize === null || packSize === undefined || !Number.isFinite(packSize) || packSize <= 0) {
    return null;
  }
  return Math.round((price / packSize) * 100) / 100;
}

export function inferCategory(p: Pick<IMedicineProduct, 'category' | 'genericName'>): string {
  if (p.category && p.category.trim()) return p.category.trim();
  const g = (p.genericName || '').toLowerCase();
  if (/paracetamol|ibuprofen|diclofenac/.test(g)) return 'Pain & Fever';
  if (/amoxicillin|azithromycin|cefixime|ciprofloxacin/.test(g)) return 'Antibiotics';
  if (/amlodipine|losartan|telmisartan|atorvastatin|clopidogrel/.test(g)) return 'Cardiac & BP';
  if (/metformin|glimepiride|insulin/.test(g)) return 'Diabetes';
  if (/pantoprazole|omeprazole|rabeprazole/.test(g)) return 'Digestive Health';
  if (/cetirizine|montelukast|fexofenadine/.test(g)) return 'Allergy & Respiratory';
  if (/cholecalciferol|ferrous|folic|vitamin|ors|rehydration/.test(g)) return 'Vitamins & Supplements';
  if (/levothyroxine/.test(g)) return 'Thyroid';
  return 'General Medicine';
}

export function serializeMedicineProduct(p: IMedicineProduct): MedicineProductSummary {
  const isDemo =
    typeof p.isDemo === 'boolean'
      ? p.isDemo
      : p.provenance?.verificationStatus === 'DEMO_ILLUSTRATIVE';
  const lastUpdatedAt =
    p.lastUpdatedAt instanceof Date
      ? p.lastUpdatedAt.toISOString()
      : p.provenance?.lastUpdatedAt || p.updatedAt?.toISOString() || new Date().toISOString();
  const generic = isGenericProduct(p);

  return {
    id: p._id.toString(),
    medicineId: p.medicineId,
    name: p.name || p.brandName,
    brandName: p.brandName,
    genericName: p.genericName,
    isGeneric: generic,
    category: inferCategory(p),
    description: p.description || `${p.genericName} ${p.dosageForm} (${p.route}, ${p.releaseType} release)`,
    activeIngredients: p.activeIngredients,
    dosageForm: p.dosageForm,
    route: p.route,
    releaseType: normalizeReleaseType(p.releaseType) || p.releaseType,
    isCombination: Boolean(
      p.isCombination ||
        p.activeIngredients.length > 1 ||
        p.activeIngredients.some((i) => i.name.includes('+')),
    ),
    narrowTherapeuticIndex: Boolean(p.narrowTherapeuticIndex),
    packSize: p.packSize,
    packUnit: p.packUnit,
    manufacturer: p.manufacturer,
    regulatoryCode: p.regulatoryCode,
    regulatoryStatus: p.regulatoryStatus || (isDemo ? 'DEMO_ONLY' : 'UNVERIFIED'),
    price: p.price,
    pricePerUnit: computePerUnitPrice(p.price, p.packSize),
    currency: p.currency || 'INR',
    pharmacyProvider: p.pharmacyProvider,
    inStock: p.inStock,
    dataSource: p.dataSource || p.provenance?.sourceName || 'Not available',
    isDemo,
    lastUpdatedAt,
    provenance: {
      sourceName: p.provenance?.sourceName || p.dataSource || 'Not available',
      sourceType: p.provenance?.sourceType || 'MANUAL',
      sourceUrl: p.provenance?.sourceUrl,
      verificationStatus: p.provenance?.verificationStatus || (isDemo ? 'DEMO_ILLUSTRATIVE' : 'UNVERIFIED'),
      lastVerifiedAt: p.provenance?.lastVerifiedAt ?? null,
      lastUpdatedAt,
    },
  };
}

/**
 * Deterministic pharmaceutical equivalence validator.
 * Never uses an LLM. Evaluates structured ingredient & formulation fields.
 *
 * Returns one of:
 * - EXACT_EQUIVALENT
 * - NOT_EQUIVALENT
 * - INSUFFICIENT_DATA
 * - REQUIRES_PHARMACIST_REVIEW
 */
export function evaluateEquivalence(
  ref: Pick<
    IMedicineProduct,
    | 'activeIngredients'
    | 'dosageForm'
    | 'route'
    | 'releaseType'
    | 'isCombination'
    | 'narrowTherapeuticIndex'
  >,
  candidate: Pick<
    IMedicineProduct,
    | 'activeIngredients'
    | 'dosageForm'
    | 'route'
    | 'releaseType'
    | 'isCombination'
    | 'narrowTherapeuticIndex'
  >,
): MedicineEquivalenceEvaluation {
  const reasons: string[] = [];
  const warnings: string[] = [];

  // 1. Check data completeness first
  const refIngs = ref.activeIngredients ?? [];
  const candIngs = candidate.activeIngredients ?? [];
  if (
    refIngs.length === 0 ||
    candIngs.length === 0 ||
    !refIngs.every(isValidIngredient) ||
    !candIngs.every(isValidIngredient)
  ) {
    return {
      status: 'INSUFFICIENT_DATA',
      reasons: ['Missing or incomplete active ingredient, strength, or unit information.'],
      warnings: ['Cannot determine equivalence without complete structured composition data.'],
    };
  }

  if (!ref.dosageForm?.trim() || !candidate.dosageForm?.trim()) {
    return {
      status: 'INSUFFICIENT_DATA',
      reasons: ['Dosage form information is missing for one or both medicines.'],
      warnings: ['Complete dosage form data is required to validate equivalence.'],
    };
  }

  if (!ref.route?.trim() || !candidate.route?.trim()) {
    return {
      status: 'INSUFFICIENT_DATA',
      reasons: ['Route of administration is missing for one or both medicines.'],
      warnings: ['Route of administration must be verified before comparison.'],
    };
  }

  if (!ref.releaseType?.trim() || !candidate.releaseType?.trim()) {
    return {
      status: 'INSUFFICIENT_DATA',
      reasons: ['Release mechanism information is missing for one or both medicines.'],
      warnings: ['Immediate-release and modified-release products are not interchangeable.'],
    };
  }

  // 2. Combination vs single-ingredient check
  const refIsCombo = Boolean(
    ref.isCombination || refIngs.length > 1 || refIngs.some((i) => i.name.includes('+')),
  );
  const candIsCombo = Boolean(
    candidate.isCombination || candIngs.length > 1 || candIngs.some((i) => i.name.includes('+')),
  );
  if (refIsCombo !== candIsCombo || refIngs.length !== candIngs.length) {
    reasons.push(
      refIsCombo !== candIsCombo
        ? 'Single-ingredient and combination medicines cannot be treated as equivalent.'
        : `Ingredient count mismatch (${refIngs.length} vs ${candIngs.length}).`,
    );
  }

  // 3. Exact active ingredient, strength, and unit signature
  const refSig = buildIngredientSignature(refIngs);
  const candSig = buildIngredientSignature(candIngs);
  if (refSig !== candSig) {
    reasons.push('Active ingredients, strengths, or units do not match exactly.');
  }

  // 4. Dosage form
  const refForm = normalizeUnit(ref.dosageForm);
  const candForm = normalizeUnit(candidate.dosageForm);
  if (refForm !== candForm) {
    reasons.push(`Dosage form mismatch (${ref.dosageForm} vs ${candidate.dosageForm}).`);
  }

  // 5. Route of administration
  const refRoute = ref.route.trim().toLowerCase();
  const candRoute = candidate.route.trim().toLowerCase();
  if (refRoute !== candRoute) {
    reasons.push(`Route mismatch (${ref.route} vs ${candidate.route}).`);
  }

  // 6. Release mechanism
  const refRelease = normalizeReleaseType(ref.releaseType);
  const candRelease = normalizeReleaseType(candidate.releaseType);
  if (refRelease !== candRelease) {
    reasons.push(
      `Release mechanism mismatch (${refRelease} vs ${candRelease}). Immediate and extended-release formulations are not interchangeable.`,
    );
  }

  if (reasons.length > 0) {
    return {
      status: 'NOT_EQUIVALENT',
      reasons,
      warnings,
      normalizedSignature: refSig,
    };
  }

  // 7. Special clinical caution cases that match structurally but require pharmacist/doctor review
  let status: EquivalenceStatus = 'EXACT_EQUIVALENT';
  if (ref.narrowTherapeuticIndex || candidate.narrowTherapeuticIndex) {
    status = 'REQUIRES_PHARMACIST_REVIEW';
    warnings.push(
      'Narrow therapeutic index medicine — do not switch brands without explicit physician or pharmacist approval.',
    );
  }
  if (refRelease !== 'IMMEDIATE') {
    status = 'REQUIRES_PHARMACIST_REVIEW';
    warnings.push(
      `Modified-release formulation (${refRelease}) — release profiles can differ across manufacturers.`,
    );
  }
  if (refIsCombo) {
    warnings.push(
      'Combination medicine — confirm every active ingredient and strength matches your prescription.',
    );
  }

  return {
    status,
    reasons: [],
    warnings,
    normalizedSignature: refSig,
  };
}

/**
 * Backward-compatible helper used by existing callers (e.g., AI tools).
 */
export function checkEquivalence(
  ref: IMedicineProduct,
  candidate: IMedicineProduct,
): { match: boolean; status: EquivalenceStatus; reasons: string[]; warnings: string[] } {
  const evalResult = evaluateEquivalence(ref, candidate);
  return {
    match: evalResult.status === 'EXACT_EQUIVALENT',
    status: evalResult.status,
    reasons: evalResult.reasons,
    warnings: evalResult.warnings,
  };
}

/**
 * Compute price optimization across strictly equivalent products,
 * normalizing pack prices ONLY when unit and formulation match identically.
 */
export function computePriceOptimization(
  reference: MedicineProductSummary,
  alternatives: MedicineProductSummary[],
): MedicinePriceOptimization {
  const refUnitNorm = normalizePackUnit(reference.packUnit, reference.dosageForm);
  const allComparable: MedicineProductSummary[] = [
    reference,
    ...alternatives.filter(
      (a) => normalizePackUnit(a.packUnit, a.dosageForm) === refUnitNorm,
    ),
  ];

  const priced = allComparable.filter(
    (p) => p.price !== null && p.pricePerUnit !== null && p.packSize > 0,
  );

  const hasVerifiedPrices = priced.some(
    (p) => !p.isDemo && p.provenance.verificationStatus === 'VERIFIED',
  );
  const onlyDemoPrices = priced.length > 0 && priced.every((p) => p.isDemo);

  if (priced.length < 2) {
    return {
      comparableCount: priced.length,
      currency: reference.currency || 'INR',
      packUnit: reference.packUnit,
      referencePackSize: reference.packSize,
      lowestUnitPrice: priced[0]?.pricePerUnit ?? null,
      highestUnitPrice: priced[0]?.pricePerUnit ?? null,
      lowestNormalizedPackPrice:
        priced[0]?.pricePerUnit !== null && priced[0]?.pricePerUnit !== undefined
          ? Math.round(priced[0].pricePerUnit * reference.packSize * 100) / 100
          : null,
      highestNormalizedPackPrice:
        priced[0]?.pricePerUnit !== null && priced[0]?.pricePerUnit !== undefined
          ? Math.round(priced[0].pricePerUnit * reference.packSize * 100) / 100
          : null,
      maxSavingsAmount: null,
      maxSavingsPercent: null,
      hasVerifiedPrices,
      onlyDemoPrices,
      note: 'At least two comparable priced formulations with identical units are required to calculate savings.',
    };
  }

  const unitPrices = priced.map((p) => p.pricePerUnit as number);
  const lowestUnitPrice = Math.min(...unitPrices);
  const highestUnitPrice = Math.max(...unitPrices);
  const lowestNormalizedPackPrice = Math.round(lowestUnitPrice * reference.packSize * 100) / 100;
  const highestNormalizedPackPrice = Math.round(highestUnitPrice * reference.packSize * 100) / 100;
  const maxSavingsAmount = Math.round((highestNormalizedPackPrice - lowestNormalizedPackPrice) * 100) / 100;
  const maxSavingsPercent =
    highestNormalizedPackPrice > 0
      ? Math.round((maxSavingsAmount / highestNormalizedPackPrice) * 1000) / 10
      : null;

  return {
    comparableCount: priced.length,
    currency: reference.currency || 'INR',
    packUnit: reference.packUnit,
    referencePackSize: reference.packSize,
    lowestUnitPrice,
    highestUnitPrice,
    lowestNormalizedPackPrice,
    highestNormalizedPackPrice,
    maxSavingsAmount,
    maxSavingsPercent,
    hasVerifiedPrices,
    onlyDemoPrices,
    note: onlyDemoPrices
      ? 'ILLUSTRATIVE DEMO — Savings are calculated from synthetic demo prices normalized to the reference pack size, not real pharmacy offers. Cheapest price does not automatically mean the medicine should be substituted.'
      : 'Calculated per unit normalized to the reference pack size. Cheapest price does not automatically mean the medicine should be substituted.',
  };
}
