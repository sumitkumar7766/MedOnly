import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate';
import { TreatmentModel } from '../../models/Treatment.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { HospitalModel } from '../../models/Hospital.model';
import { DiagnosticTestModel, DiagnosticCostRecordModel } from '../../models/Diagnostic.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import type { CostEstimateResult, HospitalCostComparisonItem, RoomCategory } from '@medonly/shared-types';

const router = Router();

const ROOM_ENUM = z.enum(['GENERAL_WARD', 'SHARED_ROOM', 'PRIVATE_ROOM', 'DELUXE_ROOM', 'ICU']);

const estimateSchema = z.object({
  treatmentId: z.string().min(12),
  city: z.string().trim().min(2),
  hospitalId: z.string().optional(),
  roomCategory: ROOM_ENUM.default('PRIVATE_ROOM'),
});

const compareSchema = z.object({
  treatmentId: z.string().min(12),
  city: z.string().trim().min(2),
  roomCategory: ROOM_ENUM.default('PRIVATE_ROOM'),
  hospitalIds: z.array(z.string().min(12)).min(2).max(5),
});

const ESTIMATOR_DISCLAIMER =
  'Estimates are informational ranges derived from available records and are not guaranteed final hospital bills. Actual charges depend on clinical complexity, length of stay, and physician evaluation.';

function isRecordActive(effectiveTo?: Date | null): boolean {
  if (!effectiveTo) return true;
  return effectiveTo.getTime() >= Date.now();
}

export async function calculateCostEstimate(input: {
  treatmentId: string;
  city: string;
  hospitalId?: string;
  roomCategory: RoomCategory;
}): Promise<CostEstimateResult> {
  const treatment = await TreatmentModel.findById(input.treatmentId).lean();
  if (!treatment) {
    throw new AppError(404, 'Treatment not found in catalog.');
  }

  const cityRegex = new RegExp(`^${input.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

  // 1. Try hospital-specific record first
  if (input.hospitalId) {
    const hospital = await HospitalModel.findById(input.hospitalId).lean();
    const record = await TreatmentCostRecordModel.findOne({
      treatmentId: treatment._id,
      hospitalId: input.hospitalId,
      roomCategory: input.roomCategory,
      isActive: true,
    })
      .sort({ updatedAt: -1 })
      .lean();

    if (record && isRecordActive(record.effectiveTo)) {
      return {
        available: true,
        treatmentId: treatment._id.toString(),
        treatmentName: treatment.name,
        city: record.city,
        hospitalId: input.hospitalId,
        hospitalName: hospital?.name ?? null,
        roomCategory: input.roomCategory,
        minimumCost: record.minimumCost,
        maximumCost: record.maximumCost,
        currency: record.currency,
        pricingType: record.pricingType,
        scope: 'HOSPITAL_SPECIFIC',
        costComponents: record.costComponents,
        excludedComponents: record.excludedComponents,
        dataQuality:
          record.provenance.verificationStatus === 'VERIFIED' ||
          record.provenance.verificationStatus === 'HOSPITAL_PUBLISHED'
            ? 'HIGH'
            : 'LOW',
        sourceInformation: [record.provenance],
        lastVerifiedAt: record.provenance.lastVerifiedAt ?? null,
        limitations:
          record.pricingType === 'DEMO_ILLUSTRATIVE'
            ? ['This figure is clearly labelled illustrative demo data, not a verified hospital quote.']
            : ['Verify final inclusions directly with the hospital billing desk prior to admission.'],
        disclaimer: ESTIMATOR_DISCLAIMER,
      };
    }
  }

  // 2. Fallback to regional records for the same treatment, city, and room category
  const regionalRecords = (
    await TreatmentCostRecordModel.find({
      treatmentId: treatment._id,
      city: cityRegex,
      roomCategory: input.roomCategory,
      isActive: true,
    }).lean()
  ).filter((r) => isRecordActive(r.effectiveTo));

  if (regionalRecords.length === 0) {
    return {
      available: false,
      reason: `No active pricing records are currently available for ${treatment.name} (${input.roomCategory.replace(/_/g, ' ')}) in ${input.city}.`,
      treatmentId: treatment._id.toString(),
      treatmentName: treatment.name,
      city: input.city,
      hospitalId: input.hospitalId ?? null,
      hospitalName: null,
      roomCategory: input.roomCategory,
      minimumCost: null,
      maximumCost: null,
      currency: 'INR',
      pricingType: null,
      scope: 'UNAVAILABLE',
      costComponents: [],
      excludedComponents: [],
      dataQuality: 'INSUFFICIENT',
      sourceInformation: [],
      lastVerifiedAt: null,
      limitations: ['MedOnly does not fabricate prices when verified or regional records are missing.'],
      disclaimer: ESTIMATOR_DISCLAIMER,
    };
  }

  const minCost = Math.min(...regionalRecords.map((r) => r.minimumCost));
  const maxCost = Math.max(...regionalRecords.map((r) => r.maximumCost));
  const primary = regionalRecords[0];

  return {
    available: true,
    treatmentId: treatment._id.toString(),
    treatmentName: treatment.name,
    city: input.city,
    hospitalId: input.hospitalId ?? null,
    hospitalName: null,
    roomCategory: input.roomCategory,
    minimumCost: minCost,
    maximumCost: maxCost,
    currency: primary.currency,
    pricingType: primary.pricingType,
    scope: 'REGIONAL_RANGE',
    costComponents: primary.costComponents,
    excludedComponents: primary.excludedComponents,
    dataQuality: regionalRecords.some((r) => r.pricingType === 'DEMO_ILLUSTRATIVE')
      ? 'LOW'
      : regionalRecords.length >= 2
        ? 'MEDIUM'
        : 'LOW',
    sourceInformation: regionalRecords.map((r) => r.provenance),
    lastVerifiedAt: primary.provenance.lastVerifiedAt ?? null,
    limitations: [
      `Regional range aggregated across ${regionalRecords.length} record(s) in ${input.city}.`,
      ...(regionalRecords.some((r) => r.pricingType === 'DEMO_ILLUSTRATIVE')
        ? ['Contains illustrative demo values — not verified hospital quotes.']
        : []),
    ],
    disclaimer: ESTIMATOR_DISCLAIMER,
  };
}

// Treatment Catalog
router.get('/treatments/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await TreatmentModel.distinct('category', { isActive: true });
    sendSuccess(res, 200, 'Treatment categories retrieved.', {
      items: (categories as string[]).sort(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/treatments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.q && typeof req.query.q === 'string') {
      const rx = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { specialty: rx }, { category: rx }, { code: rx }];
    }
    if (req.query.category && typeof req.query.category === 'string') {
      filter.category = req.query.category.trim();
    }
    const docs = await TreatmentModel.find(filter).sort({ name: 1 }).limit(100).lean();
    sendSuccess(res, 200, 'Treatments retrieved.', {
      items: docs.map((t) => ({
        id: t._id.toString(),
        code: t.code,
        name: t.name,
        category: t.category,
        specialty: t.specialty,
        description: t.description,
        clinicalContext: t.clinicalContext,
        typicalComponents: t.typicalComponents,
        isActive: t.isActive,
        updatedAt: t.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/treatments/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const t = await TreatmentModel.findById(req.params.id).lean();
    if (!t) throw new AppError(404, 'Treatment not found.');
    sendSuccess(res, 200, 'Treatment retrieved.', {
      treatment: { ...t, id: t._id.toString() },
    });
  } catch (err) {
    next(err);
  }
});

// Rule-Based Cost Estimation
router.post(
  '/cost-estimator/estimate',
  validate({ body: estimateSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await calculateCostEstimate(req.body);
      sendSuccess(res, 200, result.available ? 'Cost estimate generated.' : 'Estimate unavailable.', result);
    } catch (err) {
      next(err);
    }
  },
);

// Comparability-Checked Hospital Cost Comparison
router.post(
  '/cost-estimator/compare',
  validate({ body: compareSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { treatmentId, city, roomCategory, hospitalIds } = req.body as {
        treatmentId: string;
        city: string;
        roomCategory: RoomCategory;
        hospitalIds: string[];
      };
      const hospitals = await HospitalModel.find({ _id: { $in: hospitalIds } }).lean();
      const hospitalMap = new Map(hospitals.map((h) => [h._id.toString(), h]));

      const comparisons: HospitalCostComparisonItem[] = [];
      for (const hid of hospitalIds) {
        const hospital = hospitalMap.get(hid);
        if (!hospital) continue;
        const record = await TreatmentCostRecordModel.findOne({
          treatmentId,
          hospitalId: hid,
          roomCategory,
          isActive: true,
        }).lean();
        const active = record && isRecordActive(record.effectiveTo);

        comparisons.push({
          hospitalId: hid,
          hospitalName: hospital.name,
          hospitalType: hospital.hospitalType,
          city: hospital.city,
          roomCategory,
          available: Boolean(active),
          minimumCost: active && record ? record.minimumCost : null,
          maximumCost: active && record ? record.maximumCost : null,
          currency: record?.currency ?? 'INR',
          pricingType: active && record ? record.pricingType : null,
          includedComponents: active && record ? record.costComponents.map((c) => c.name) : [],
          excludedComponents: active && record ? record.excludedComponents : [],
          sourceInformation: active && record ? [record.provenance] : [],
          lastVerifiedAt: active && record ? (record.provenance.lastVerifiedAt ?? null) : null,
          incompleteDataWarning: active
            ? null
            : 'No active hospital-specific pricing record for this room category; comparison is incomplete.',
        });
      }

      const comparableRecords = comparisons.filter((c) => c.available && c.minimumCost !== null);
      const allSameCoverage =
        comparableRecords.length === comparisons.length && comparableRecords.length >= 2;

      let potentialSavingsRange: { minDiff: number; maxDiff: number; note: string } | null = null;
      if (comparableRecords.length >= 2) {
        const sortedByMin = [...comparableRecords].sort(
          (a, b) => (a.minimumCost ?? 0) - (b.minimumCost ?? 0),
        );
        const lowest = sortedByMin[0];
        const highest = sortedByMin[sortedByMin.length - 1];
        const minDiff = Math.max(0, (highest.minimumCost ?? 0) - (lowest.minimumCost ?? 0));
        const maxDiff = Math.max(0, (highest.maximumCost ?? 0) - (lowest.maximumCost ?? 0));
        potentialSavingsRange = {
          minDiff,
          maxDiff,
          note:
            'Potential estimated difference only — NOT guaranteed savings. Lower price does not imply equivalent clinical outcomes or facilities.',
        };
      }

      sendSuccess(res, 200, 'Hospital cost comparison generated.', {
        comparisons,
        allRecordsComparable: allSameCoverage,
        potentialSavingsRange,
        disclaimer: ESTIMATOR_DISCLAIMER,
      });
    } catch (err) {
      next(err);
    }
  },
);

// Diagnostics Catalog & Cost Search
router.get('/diagnostics', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.q && typeof req.query.q === 'string') {
      const rx = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { category: rx }, { code: rx }];
    }
    if (req.query.category && typeof req.query.category === 'string') {
      filter.category = req.query.category.trim();
    }
    const tests = await DiagnosticTestModel.find(filter).sort({ name: 1 }).lean();
    sendSuccess(res, 200, 'Diagnostic tests retrieved.', {
      items: tests.map((t) => ({
        id: t._id.toString(),
        code: t.code,
        name: t.name,
        category: t.category,
        description: t.description,
        sampleType: t.sampleType,
        isActive: t.isActive,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/diagnostics/costs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.diagnosticTestId && typeof req.query.diagnosticTestId === 'string') {
      filter.diagnosticTestId = req.query.diagnosticTestId;
    }
    if (req.query.city && typeof req.query.city === 'string') {
      filter.city = new RegExp(`^${req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }
    const records = await DiagnosticCostRecordModel.find(filter)
      .populate('diagnosticTestId', 'name code category')
      .sort({ minimumPrice: 1 })
      .limit(100)
      .lean();
    sendSuccess(res, 200, 'Diagnostic cost records retrieved.', { items: records });
  } catch (err) {
    next(err);
  }
});

export const costsRouter = router;
