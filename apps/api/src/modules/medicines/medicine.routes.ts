import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate';
import { MedicineProductModel, type IMedicineProduct } from '../../models/Medicine.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import type { MedicineComparisonResult } from '@medonly/shared-types';

const router = Router();

const MEDICINE_DISCLAIMER =
  'Price comparisons are strictly informational. Never switch, stop, or adjust a prescribed medication without consulting your prescribing doctor or licensed pharmacist.';

function ingredientSignature(p: Pick<IMedicineProduct, 'activeIngredients'>): string {
  return [...p.activeIngredients]
    .map((i) => `${i.name.trim().toLowerCase()}|${i.strength.trim().toLowerCase()}|${i.unit.trim().toLowerCase()}`)
    .sort()
    .join('+');
}

function serializeProduct(p: IMedicineProduct) {
  return {
    id: p._id.toString(),
    medicineId: p.medicineId,
    brandName: p.brandName,
    genericName: p.genericName,
    activeIngredients: p.activeIngredients,
    dosageForm: p.dosageForm,
    route: p.route,
    releaseType: p.releaseType,
    isCombination: p.isCombination,
    narrowTherapeuticIndex: p.narrowTherapeuticIndex,
    packSize: p.packSize,
    packUnit: p.packUnit,
    manufacturer: p.manufacturer,
    regulatoryCode: p.regulatoryCode,
    price: p.price,
    currency: p.currency,
    pharmacyProvider: p.pharmacyProvider,
    inStock: p.inStock,
    provenance: p.provenance,
  };
}

export function checkEquivalence(
  ref: IMedicineProduct,
  candidate: IMedicineProduct,
): { match: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (ingredientSignature(ref) !== ingredientSignature(candidate)) {
    reasons.push('Active ingredients or strengths do not match exactly.');
  }
  if (ref.dosageForm.toLowerCase() !== candidate.dosageForm.toLowerCase()) {
    reasons.push(`Dosage form mismatch (${ref.dosageForm} vs ${candidate.dosageForm}).`);
  }
  if (ref.route.toLowerCase() !== candidate.route.toLowerCase()) {
    reasons.push(`Route mismatch (${ref.route} vs ${candidate.route}).`);
  }
  if (ref.releaseType.toLowerCase() !== candidate.releaseType.toLowerCase()) {
    reasons.push(`Release mechanism mismatch (${ref.releaseType} vs ${candidate.releaseType}).`);
  }
  return { match: reasons.length === 0, reasons };
}

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.q && typeof req.query.q === 'string') {
      const rx = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { brandName: rx },
        { genericName: rx },
        { manufacturer: rx },
        { 'activeIngredients.name': rx },
      ];
    }
    const products = await MedicineProductModel.find(filter).sort({ brandName: 1 }).limit(50);
    sendSuccess(res, 200, 'Medicines retrieved.', {
      items: products.map(serializeProduct),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rx = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
    const filter: Record<string, unknown> = { isActive: true };
    if (rx) {
      filter.$or = [
        { brandName: rx },
        { genericName: rx },
        { manufacturer: rx },
        { 'activeIngredients.name': rx },
      ];
    }
    const products = await MedicineProductModel.find(filter).sort({ brandName: 1 }).limit(50);
    sendSuccess(res, 200, 'Medicine search completed.', {
      items: products.map(serializeProduct),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await MedicineProductModel.findById(req.params.id);
    if (!product) throw new AppError(404, 'Medicine product not found.');
    sendSuccess(res, 200, 'Medicine product retrieved.', {
      product: serializeProduct(product),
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
      const reference = await MedicineProductModel.findById(req.body.productId);
      if (!reference) throw new AppError(404, 'Reference medicine product not found.');

      const candidates = await MedicineProductModel.find({
        _id: { $ne: reference._id },
        isActive: true,
        medicineId: reference.medicineId,
      });

      const safetyWarnings: string[] = [
        'Always confirm any generic or brand switch with your prescribing doctor or pharmacist.',
      ];
      if (reference.narrowTherapeuticIndex) {
        safetyWarnings.push(
          'Caution: This medicine is flagged as narrow therapeutic index — avoid switching brands without explicit physician approval.',
        );
      }
      if (reference.releaseType.toUpperCase() !== 'IMMEDIATE') {
        safetyWarnings.push(
          `Modified-release formulation (${reference.releaseType}) — release characteristics may differ across manufacturers.`,
        );
      }
      if (reference.isCombination) {
        safetyWarnings.push(
          'Combination product — verify every active ingredient and strength matches your prescription.',
        );
      }

      const incompatibilityReasons: string[] = [];
      const refPerUnit =
        reference.price !== null && reference.packSize > 0
          ? Math.round((reference.price / reference.packSize) * 100) / 100
          : null;

      const alternatives = candidates
        .filter((c) => {
          const check = checkEquivalence(reference, c);
          if (!check.match) {
            incompatibilityReasons.push(`${c.brandName}: ${check.reasons.join(' ')}`);
            return false;
          }
          return true;
        })
        .map((c) => {
          const candPerUnit =
            c.price !== null && c.packSize > 0
              ? Math.round((c.price / c.packSize) * 100) / 100
              : null;
          const savingsPerUnit =
            refPerUnit !== null && candPerUnit !== null ? refPerUnit - candPerUnit : null;
          const savingsAmount =
            savingsPerUnit !== null
              ? Math.round(savingsPerUnit * reference.packSize * 100) / 100
              : null;
          const savingsPercent =
            savingsPerUnit !== null && refPerUnit !== null && refPerUnit > 0
              ? Math.round((savingsPerUnit / refPerUnit) * 1000) / 10
              : null;

          return {
            product: serializeProduct(c),
            perUnitPrice: candPerUnit,
            referencePerUnitPrice: refPerUnit,
            potentialSavingsAmount: savingsAmount,
            potentialSavingsPercent: savingsPercent,
            assumption: `Compared per ${reference.packUnit} normalized to reference pack size (${reference.packSize} ${reference.packUnit}).`,
          };
        });

      const payload: MedicineComparisonResult = {
        comparable: alternatives.length > 0,
        incompatibilityReasons,
        referenceProduct: serializeProduct(reference),
        alternatives,
        safetyWarnings,
        disclaimer: MEDICINE_DISCLAIMER,
      };

      sendSuccess(res, 200, 'Medicine equivalence comparison completed.', payload);
    } catch (err) {
      next(err);
    }
  },
);

export const medicinesRouter = router;
