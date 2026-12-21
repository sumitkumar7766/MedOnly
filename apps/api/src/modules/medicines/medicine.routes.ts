import mongoose from 'mongoose';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { MedicineProductModel, type IMedicineProduct } from '../../models/Medicine.model';
import { PharmacyPriceModel, type IPharmacyPrice } from '../../models/PharmacyPrice.model';
import { SavedItemModel } from '../../models/SavedItem.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import type {
  MedicineComparisonAlternative,
  MedicineComparisonResult,
  MedicinePriceHistoryPoint,
  PharmacyPriceSummary,
} from '@medonly/shared-types';
import {
  MEDICINE_DISCLAIMER,
  checkEquivalence,
  computePerUnitPrice,
  computePriceOptimization,
  evaluateEquivalence,
  inferCategory,
  normalizePackUnit,
  serializeMedicineProduct,
} from './medicineEquivalenceService';

export { checkEquivalence, evaluateEquivalence };

const router = Router();

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertValidObjectId(id: string | string[] | undefined, label = 'medicine ID'): string {
  const value = Array.isArray(id) ? id[0] : id;
  if (!value || !mongoose.isValidObjectId(value)) {
    throw new AppError(400, `Invalid ${label}.`);
  }
  return value;
}

function serializePharmacyPrice(
  pp: IPharmacyPrice,
  brandName: string,
): PharmacyPriceSummary {
  const mrp = pp.mrp ?? null;
  const sellingPrice = pp.sellingPrice ?? null;
  const discountPercent =
    mrp !== null && sellingPrice !== null && mrp > 0 && sellingPrice <= mrp
      ? Math.round(((mrp - sellingPrice) / mrp) * 1000) / 10
      : null;
  return {
    id: pp._id.toString(),
    medicineId: pp.medicineId.toString(),
    pharmacyId: pp.pharmacyId ? pp.pharmacyId.toString() : null,
    pharmacyName: pp.pharmacyName,
    brandName,
    mrp,
    sellingPrice,
    discountPercent,
    packSize: pp.packSize,
    packUnit: pp.packUnit,
    pricePerUnit: computePerUnitPrice(sellingPrice ?? mrp, pp.packSize),
    currency: pp.currency || 'INR',
    availability: pp.availability || 'UNAVAILABLE',
    source: pp.source,
    isVerified: Boolean(pp.isVerified),
    isDemo: Boolean(pp.isDemo),
    purchaseUrl: pp.purchaseUrl ?? null,
    lastUpdatedAt:
      pp.lastUpdatedAt instanceof Date
        ? pp.lastUpdatedAt.toISOString()
        : new Date().toISOString(),
  };
}

function buildSearchFilter(query: Request['query']): Record<string, unknown> {
  const filter: Record<string, unknown> = { isActive: true };
  const andConditions: Record<string, unknown>[] = [];

  if (typeof query.q === 'string' && query.q.trim().length > 0) {
    const tokens = query.q.trim().split(/\s+/).slice(0, 6);
    for (const token of tokens) {
      const rx = new RegExp(escapeRegex(token), 'i');
      andConditions.push({
        $or: [
          { brandName: rx },
          { name: rx },
          { genericName: rx },
          { manufacturer: rx },
          { category: rx },
          { dosageForm: rx },
          { 'activeIngredients.name': rx },
          { 'activeIngredients.strength': rx },
        ],
      });
    }
  }

  if (typeof query.type === 'string' && query.type.trim()) {
    const t = query.type.trim().toUpperCase();
    if (t === 'GENERIC') {
      andConditions.push({
        $or: [{ isGeneric: true }, { brandName: /generic/i }],
      });
    } else if (t === 'BRAND') {
      andConditions.push({
        $and: [{ isGeneric: { $ne: true } }, { brandName: { $not: /generic/i } }],
      });
    }
  }

  if (typeof query.ingredient === 'string' && query.ingredient.trim()) {
    const rx = new RegExp(escapeRegex(query.ingredient.trim()), 'i');
    andConditions.push({
      $or: [{ 'activeIngredients.name': rx }, { genericName: rx }],
    });
  }

  if (typeof query.strength === 'string' && query.strength.trim()) {
    const rx = new RegExp(`^${escapeRegex(query.strength.trim())}`, 'i');
    andConditions.push({ 'activeIngredients.strength': rx });
  }

  if (typeof query.dosageForm === 'string' && query.dosageForm.trim()) {
    const rx = new RegExp(`^${escapeRegex(query.dosageForm.trim())}$`, 'i');
    andConditions.push({ dosageForm: rx });
  }

  if (typeof query.manufacturer === 'string' && query.manufacturer.trim()) {
    const rx = new RegExp(escapeRegex(query.manufacturer.trim()), 'i');
    andConditions.push({ manufacturer: rx });
  }

  if (typeof query.category === 'string' && query.category.trim()) {
    const rx = new RegExp(escapeRegex(query.category.trim()), 'i');
    andConditions.push({ category: rx });
  }

  if (typeof query.minPrice === 'string' && query.minPrice.trim() !== '') {
    const n = Number(query.minPrice);
    if (Number.isFinite(n) && n >= 0) {
      andConditions.push({ price: { $gte: n } });
    }
  }

  if (typeof query.maxPrice === 'string' && query.maxPrice.trim() !== '') {
    const n = Number(query.maxPrice);
    if (Number.isFinite(n) && n >= 0) {
      andConditions.push({ price: { $lte: n } });
    }
  }

  if (query.verifiedOnly === 'true') {
    andConditions.push({
      'provenance.verificationStatus': 'VERIFIED',
      isDemo: { $ne: true },
    });
  } else if (query.dataType === 'DEMO') {
    andConditions.push({
      $or: [{ isDemo: true }, { 'provenance.verificationStatus': 'DEMO_ILLUSTRATIVE' }],
    });
  } else if (query.dataType === 'VERIFIED') {
    andConditions.push({
      'provenance.verificationStatus': 'VERIFIED',
      isDemo: { $ne: true },
    });
  }

  if (query.availability === 'IN_STOCK') {
    andConditions.push({ inStock: true });
  } else if (query.availability === 'OUT_OF_STOCK') {
    andConditions.push({ inStock: false });
  }

  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }
  return filter;
}

function buildSort(sortParam: unknown): Record<string, 1 | -1> {
  const s = typeof sortParam === 'string' ? sortParam.trim().toLowerCase() : 'name_asc';
  switch (s) {
    case 'price_asc':
      return { price: 1, brandName: 1 };
    case 'price_desc':
      return { price: -1, brandName: 1 };
    case 'updated_desc':
      return { updatedAt: -1, brandName: 1 };
    case 'name_desc':
      return { brandName: -1 };
    case 'name_asc':
    default:
      return { brandName: 1 };
  }
}

async function listMedicines(req: Request, res: Response, next: NextFunction, message: string) {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
    const skip = (page - 1) * limit;

    const filter = buildSearchFilter(req.query);
    const sort = buildSort(req.query.sort);

    const [products, total] = await Promise.all([
      MedicineProductModel.find(filter).sort(sort).skip(skip).limit(limit),
      MedicineProductModel.countDocuments(filter),
    ]);

    const items = products.map(serializeMedicineProduct);
    sendSuccess(res, 200, message, {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

router.get('/', (req, res, next) => void listMedicines(req, res, next, 'Medicines retrieved.'));

router.get('/search', (req, res, next) =>
  void listMedicines(req, res, next, 'Medicine search completed.'),
);

router.get('/facets', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const docs = await MedicineProductModel.find({ isActive: true })
      .select('category genericName dosageForm manufacturer activeIngredients')
      .lean();

    const categories = new Set<string>();
    const dosageForms = new Set<string>();
    const manufacturers = new Set<string>();
    const strengths = new Set<string>();
    const ingredients = new Set<string>();

    for (const d of docs) {
      categories.add(inferCategory(d));
      if (d.dosageForm) dosageForms.add(d.dosageForm);
      if (d.manufacturer) manufacturers.add(d.manufacturer);
      for (const ing of d.activeIngredients ?? []) {
        if (ing.name) ingredients.add(ing.name);
        if (ing.strength && ing.unit) strengths.add(`${ing.strength} ${ing.unit}`);
      }
    }

    sendSuccess(res, 200, 'Medicine facets retrieved.', {
      categories: [...categories].sort(),
      dosageForms: [...dosageForms].sort(),
      manufacturers: [...manufacturers].sort(),
      strengths: [...strengths].sort(),
      ingredients: [...ingredients].sort(),
    });
  } catch (err) {
    next(err);
  }
});

async function buildComparisonPayload(reference: IMedicineProduct): Promise<MedicineComparisonResult> {
  // Gather candidate pool by matching primary active ingredient name (case-insensitive)
  // OR matching medicineId — NEVER restrict strictly to identical medicineId so
  // MED-BH-01 properly compares against MED-BH-01-GEN while strict validation filters out mismatches.
  const ingredientOr: Record<string, unknown>[] = [{ medicineId: reference.medicineId }];
  for (const ing of reference.activeIngredients ?? []) {
    if (ing.name && ing.name.trim()) {
      ingredientOr.push({
        'activeIngredients.name': new RegExp(`^${escapeRegex(ing.name.trim())}$`, 'i'),
      });
    }
  }
  if (reference.genericName?.trim()) {
    ingredientOr.push({
      genericName: new RegExp(`^${escapeRegex(reference.genericName.trim())}$`, 'i'),
    });
  }

  const candidates = await MedicineProductModel.find({
    _id: { $ne: reference._id },
    isActive: true,
    $or: ingredientOr,
  }).limit(100);

  const safetyWarnings: string[] = [
    'Always confirm any generic or brand switch with your prescribing doctor or pharmacist.',
  ];
  if (reference.narrowTherapeuticIndex) {
    safetyWarnings.push(
      'Caution: This medicine is flagged as narrow therapeutic index — avoid switching brands without explicit physician approval.',
    );
  }
  if ((reference.releaseType || '').toUpperCase() !== 'IMMEDIATE') {
    safetyWarnings.push(
      `Modified-release formulation (${reference.releaseType}) — release characteristics may differ across manufacturers.`,
    );
  }
  if (
    reference.isCombination ||
    reference.activeIngredients.length > 1 ||
    reference.activeIngredients.some((i) => i.name.includes('+'))
  ) {
    safetyWarnings.push(
      'Combination product — verify every active ingredient and strength matches your prescription.',
    );
  }

  const refSummary = serializeMedicineProduct(reference);
  const refUnitNorm = normalizePackUnit(reference.packUnit, reference.dosageForm);
  const refPerUnit = refSummary.pricePerUnit;

  const alternatives: MedicineComparisonAlternative[] = [];
  const incompatibilityReasons: string[] = [];
  const rejectedCandidates: NonNullable<MedicineComparisonResult['rejectedCandidates']> = [];

  for (const c of candidates) {
    const evalResult = evaluateEquivalence(reference, c);
    if (
      evalResult.status === 'EXACT_EQUIVALENT' ||
      evalResult.status === 'REQUIRES_PHARMACIST_REVIEW'
    ) {
      for (const w of evalResult.warnings) {
        if (!safetyWarnings.includes(w)) safetyWarnings.push(w);
      }
      const cSummary = serializeMedicineProduct(c);
      const cUnitNorm = normalizePackUnit(c.packUnit, c.dosageForm);
      const sameUnit = refUnitNorm === cUnitNorm;
      const candPerUnit = cSummary.pricePerUnit;
      const normalizedPackPrice =
        sameUnit && candPerUnit !== null
          ? Math.round(candPerUnit * reference.packSize * 100) / 100
          : null;
      const savingsPerUnit =
        sameUnit && refPerUnit !== null && candPerUnit !== null
          ? refPerUnit - candPerUnit
          : null;
      const savingsAmount =
        savingsPerUnit !== null
          ? Math.round(savingsPerUnit * reference.packSize * 100) / 100
          : null;
      const savingsPercent =
        savingsPerUnit !== null && refPerUnit !== null && refPerUnit > 0
          ? Math.round((savingsPerUnit / refPerUnit) * 1000) / 10
          : null;

      alternatives.push({
        product: cSummary,
        equivalenceStatus: evalResult.status,
        equivalenceReasons: evalResult.warnings,
        perUnitPrice: candPerUnit,
        referencePerUnitPrice: refPerUnit,
        normalizedPackPrice,
        potentialSavingsAmount: savingsAmount,
        potentialSavingsPercent: savingsPercent,
        assumption: sameUnit
          ? `Compared per ${reference.packUnit} normalized to reference pack size (${reference.packSize} ${reference.packUnit}).`
          : `Unit mismatch (${reference.packUnit} vs ${c.packUnit}) — raw pack prices are not directly comparable.`,
      });
    } else {
      const reasonText = `${c.brandName}: ${evalResult.reasons.join(' ')}`;
      incompatibilityReasons.push(reasonText);
      rejectedCandidates.push({
        productId: c._id.toString(),
        brandName: c.brandName,
        genericName: c.genericName,
        status: evalResult.status,
        reasons: evalResult.reasons,
      });
    }
  }

  // Sort alternatives lowest unit price first (nulls last)
  alternatives.sort((a, b) => {
    if (a.perUnitPrice === null && b.perUnitPrice === null) return 0;
    if (a.perUnitPrice === null) return 1;
    if (b.perUnitPrice === null) return -1;
    return a.perUnitPrice - b.perUnitPrice;
  });

  const pharmacyPriceDocs = await PharmacyPriceModel.find({
    medicineId: reference._id,
    isActive: true,
  }).sort({ sellingPrice: 1, lastUpdatedAt: -1 });

  const pharmacyPrices = pharmacyPriceDocs.map((pp) =>
    serializePharmacyPrice(pp, reference.brandName),
  );
  const livePharmacyAvailable = pharmacyPrices.some((pp) => pp.isVerified && !pp.isDemo);

  const optimization = computePriceOptimization(
    refSummary,
    alternatives.map((a) => a.product),
  );

  return {
    comparable: alternatives.length > 0,
    incompatibilityReasons,
    rejectedCandidates,
    referenceProduct: refSummary,
    alternatives,
    optimization,
    pharmacyPrices,
    livePharmacyAvailable,
    safetyWarnings,
    disclaimer: MEDICINE_DISCLAIMER,
  };
}

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const product = await MedicineProductModel.findById(id);
    if (!product || !product.isActive) {
      throw new AppError(404, 'Medicine product not found.');
    }
    sendSuccess(res, 200, 'Medicine product retrieved.', {
      product: serializeMedicineProduct(product),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/equivalents', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const reference = await MedicineProductModel.findById(id);
    if (!reference || !reference.isActive) {
      throw new AppError(404, 'Reference medicine product not found.');
    }
    const result = await buildComparisonPayload(reference);
    sendSuccess(res, 200, 'Equivalent formulations retrieved.', {
      referenceProduct: result.referenceProduct,
      equivalents: result.alternatives,
      rejectedCandidates: result.rejectedCandidates ?? [],
      safetyWarnings: result.safetyWarnings,
      disclaimer: result.disclaimer,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/compare', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const reference = await MedicineProductModel.findById(id);
    if (!reference || !reference.isActive) {
      throw new AppError(404, 'Reference medicine product not found.');
    }
    const payload = await buildComparisonPayload(reference);
    sendSuccess(res, 200, 'Medicine equivalence comparison completed.', payload);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/prices', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const product = await MedicineProductModel.findById(id);
    if (!product || !product.isActive) {
      throw new AppError(404, 'Medicine product not found.');
    }

    const sortKey = typeof req.query.sort === 'string' ? req.query.sort.toLowerCase() : 'price_asc';
    let sort: Record<string, 1 | -1>;
    switch (sortKey) {
      case 'price_desc':
        sort = { sellingPrice: -1, mrp: -1 };
        break;
      case 'name_asc':
        sort = { pharmacyName: 1 };
        break;
      case 'updated_desc':
        sort = { lastUpdatedAt: -1 };
        break;
      case 'price_asc':
      default:
        sort = { sellingPrice: 1, mrp: 1 };
        break;
    }

    const filter: Record<string, unknown> = { medicineId: product._id, isActive: true };
    if (req.query.verifiedOnly === 'true') {
      filter.isVerified = true;
      filter.isDemo = false;
    }

    const docs = await PharmacyPriceModel.find(filter).sort(sort);
    const items = docs.map((pp) => serializePharmacyPrice(pp, product.brandName));
    const livePharmacyAvailable = items.some((pp) => pp.isVerified && !pp.isDemo);

    sendSuccess(res, 200, 'Pharmacy prices retrieved.', {
      medicineId: product._id.toString(),
      brandName: product.brandName,
      packSize: product.packSize,
      packUnit: product.packUnit,
      items,
      livePharmacyAvailable,
      message: livePharmacyAvailable
        ? null
        : 'Live pharmacy pricing is currently unavailable.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/price-history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const product = await MedicineProductModel.findById(id);
    if (!product || !product.isActive) {
      throw new AppError(404, 'Medicine product not found.');
    }

    const docs = await PharmacyPriceModel.find({
      medicineId: product._id,
    }).sort({ lastUpdatedAt: 1 });

    const points: MedicinePriceHistoryPoint[] = docs.map((pp) => ({
      recordedAt:
        pp.lastUpdatedAt instanceof Date
          ? pp.lastUpdatedAt.toISOString()
          : new Date().toISOString(),
      mrp: pp.mrp ?? null,
      sellingPrice: pp.sellingPrice ?? null,
      packSize: pp.packSize,
      packUnit: pp.packUnit,
      pricePerUnit: computePerUnitPrice(pp.sellingPrice ?? pp.mrp, pp.packSize),
      source: pp.source,
      isVerified: Boolean(pp.isVerified),
      isDemo: Boolean(pp.isDemo),
    }));

    sendSuccess(res, 200, 'Price history retrieved.', {
      medicineId: product._id.toString(),
      currency: product.currency || 'INR',
      points,
      hasHistoricalData: points.length > 0,
    });
  } catch (err) {
    next(err);
  }
});

const compareSchema = z.object({
  productId: z.string().min(12),
});

router.post(
  '/compare',
  validate({ body: compareSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = assertValidObjectId(req.body.productId, 'productId');
      const reference = await MedicineProductModel.findById(id);
      if (!reference || !reference.isActive) {
        throw new AppError(404, 'Reference medicine product not found.');
      }
      const payload = await buildComparisonPayload(reference);
      sendSuccess(res, 200, 'Medicine equivalence comparison completed.', payload);
    } catch (err) {
      next(err);
    }
  },
);

export const medicinesRouter = router;

// ============================================================================
// Dedicated patient saved-medicines router mounted at /api/v1/patient/saved-medicines
// ============================================================================
export const savedMedicinesRouter = Router();
savedMedicinesRouter.use(authenticate);

const saveMedicineSchema = z.object({
  medicineId: z.string().min(12),
});

savedMedicinesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const savedDocs = await SavedItemModel.find({
      userId: req.user!.id,
      itemType: 'MEDICINE',
    })
      .sort({ createdAt: -1 })
      .lean();
    const medIds = savedDocs.map((s) => s.itemId);
    const meds = medIds.length
      ? await MedicineProductModel.find({ _id: { $in: medIds } })
      : [];
    const medMap = new Map(meds.map((m) => [m._id.toString(), serializeMedicineProduct(m)]));

    const items = savedDocs.map((s) => ({
      id: s._id.toString(),
      medicineId: s.itemId.toString(),
      medicine: medMap.get(s.itemId.toString()) ?? null,
      createdAt: s.createdAt.toISOString(),
    }));

    sendSuccess(res, 200, 'Saved medicines retrieved.', { items });
  } catch (err) {
    next(err);
  }
});

savedMedicinesRouter.post(
  '/',
  validate({ body: saveMedicineSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const medicineId = assertValidObjectId(req.body.medicineId, 'medicineId');
      const exists = await MedicineProductModel.exists({ _id: medicineId, isActive: true });
      if (!exists) throw new AppError(404, 'Medicine not found.');

      const doc = await SavedItemModel.findOneAndUpdate(
        { userId: req.user!.id, itemType: 'MEDICINE', itemId: medicineId },
        { $setOnInsert: { userId: req.user!.id, itemType: 'MEDICINE', itemId: medicineId } },
        { upsert: true, new: true },
      );

      sendSuccess(res, 201, 'Medicine saved successfully.', {
        id: doc._id.toString(),
        itemType: doc.itemType,
        medicineId: doc.itemId.toString(),
        createdAt: doc.createdAt.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  },
);

savedMedicinesRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id, 'saved medicine ID');
    const deleted = await SavedItemModel.findOneAndDelete({
      userId: req.user!.id,
      itemType: 'MEDICINE',
      $or: [{ _id: id }, { itemId: id }],
    });
    if (!deleted) throw new AppError(404, 'Saved medicine not found.');
    sendSuccess(res, 200, 'Removed from saved medicines.');
  } catch (err) {
    next(err);
  }
});
