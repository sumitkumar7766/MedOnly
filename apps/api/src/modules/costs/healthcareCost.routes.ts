import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { aiLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { HealthcareEstimateModel } from '../../models/HealthcareEstimate.model';
import { HospitalModel } from '../../models/Hospital.model';
import { TreatmentModel } from '../../models/Treatment.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import {
  HEALTHCARE_COST_CATEGORIES,
  HEALTHCARE_COST_DISCLAIMER,
  calculateCustomTotals,
  calculateQuickEstimate,
  runAiAssistedEstimate,
  serializeEstimate,
} from './healthcareCostEstimatorService';

const router = Router();

function assertValidObjectId(id: string | string[] | undefined, label = 'estimate ID'): string {
  const value = Array.isArray(id) ? id[0] : id;
  if (!value || !mongoose.isValidObjectId(value)) {
    throw new AppError(400, `Invalid ${label}.`);
  }
  return value;
}

const lineItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  quantity: z.number().finite().min(0).max(10000),
  unit: z.string().trim().max(40).optional().default('unit'),
  unitPrice: z.number().finite().min(0).max(100_000_000),
  source: z
    .enum(['DATABASE', 'HOSPITAL_SUBMITTED', 'USER_PROVIDED', 'DEMO_ILLUSTRATIVE'])
    .optional()
    .default('USER_PROVIDED'),
  notes: z.string().trim().max(400).optional(),
});

const quickEstimateSchema = z.object({
  treatmentId: z.string().min(12).optional(),
  serviceName: z.string().trim().min(2).max(200).optional(),
  category: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2).max(100),
  hospitalId: z.string().min(12).optional(),
  hospitalType: z.string().trim().max(40).optional().default('NOT_SURE'),
  roomCategory: z.string().trim().max(40).optional().default('NOT_APPLICABLE'),
  duration: z.number().finite().min(0).max(365).nullable().optional(),
});

const customEstimateSchema = z.object({
  serviceName: z.string().trim().min(2).max(200),
  category: z.string().trim().min(1).max(100).default('OTHER'),
  city: z.string().trim().min(2).max(100).default('Bhopal'),
  hospitalId: z.string().min(12).nullable().optional(),
  hospitalName: z.string().trim().max(200).nullable().optional(),
  hospitalType: z.string().trim().max(40).optional().default('NOT_SURE'),
  roomCategory: z.string().trim().max(40).optional().default('NOT_APPLICABLE'),
  duration: z.number().finite().min(0).max(365).nullable().optional(),
  items: z.array(lineItemSchema).min(1).max(100),
  discount: z.number().finite().min(0).max(100_000_000).optional().default(0),
  confirmedInsuranceCoverage: z.number().finite().min(0).max(100_000_000).optional().default(0),
  aiExplanation: z.string().trim().max(4000).nullable().optional(),
  save: z.boolean().optional().default(false),
});

const aiEstimateSchema = z.object({
  prompt: z.string().trim().min(3).max(1200),
  city: z.string().trim().max(100).optional(),
  hospitalType: z.string().trim().max(40).optional(),
  roomCategory: z.string().trim().max(40).optional(),
  language: z.string().trim().max(10).optional().default('en'),
});

const patchEstimateSchema = z.object({
  serviceName: z.string().trim().min(2).max(200).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  hospitalName: z.string().trim().max(200).nullable().optional(),
  hospitalType: z.string().trim().max(40).optional(),
  roomCategory: z.string().trim().max(40).optional(),
  duration: z.number().finite().min(0).max(365).nullable().optional(),
  items: z.array(lineItemSchema).min(1).max(100).optional(),
  discount: z.number().finite().min(0).max(100_000_000).optional(),
  confirmedInsuranceCoverage: z.number().finite().min(0).max(100_000_000).optional(),
});

// Public catalog endpoints
router.get('/categories', (_req: Request, res: Response) => {
  sendSuccess(res, 200, 'Healthcare cost categories retrieved.', {
    items: HEALTHCARE_COST_CATEGORIES,
  });
});

router.get('/treatments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const rx = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { specialty: rx }, { category: rx }, { code: rx }];
    }
    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      filter.category = new RegExp(
        `^${req.query.category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
        'i',
      );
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
        typicalComponents: t.typicalComponents,
        isActive: t.isActive,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/pricing', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (typeof req.query.treatmentId === 'string' && mongoose.isValidObjectId(req.query.treatmentId)) {
      filter.treatmentId = req.query.treatmentId;
    }
    if (typeof req.query.city === 'string' && req.query.city.trim()) {
      filter.city = new RegExp(
        `^${req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
        'i',
      );
    }
    if (typeof req.query.roomCategory === 'string' && req.query.roomCategory.trim()) {
      filter.roomCategory = req.query.roomCategory.trim().toUpperCase();
    }
    const records = await TreatmentCostRecordModel.find(filter)
      .populate('hospitalId', 'name hospitalType city')
      .populate('treatmentId', 'name category specialty')
      .sort({ minimumCost: 1 })
      .limit(100)
      .lean();
    sendSuccess(res, 200, 'Pricing records retrieved.', { items: records });
  } catch (err) {
    next(err);
  }
});

// Mode A — Quick Estimate
router.post(
  '/estimate',
  validate({ body: quickEstimateSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.body.treatmentId && !req.body.serviceName) {
        throw new AppError(400, 'Provide either treatmentId or serviceName.');
      }
      const result = await calculateQuickEstimate(req.body);
      sendSuccess(
        res,
        200,
        result.available ? 'Quick healthcare estimate generated.' : 'Pricing data unavailable.',
        result,
      );
    } catch (err) {
      next(err);
    }
  },
);

// Mode B — Custom Manual Estimate (optionally persists when authenticated & save: true)
router.post(
  '/estimate/custom',
  validate({ body: customEstimateSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const totals = calculateCustomTotals({
        items: req.body.items,
        discount: req.body.discount,
        confirmedInsuranceCoverage: req.body.confirmedInsuranceCoverage,
      });

      let savedEstimate = null;
      if (req.body.save) {
        // Requires authenticated user to save
        await new Promise<void>((resolve, reject) => {
          authenticate(req, res, (err?: unknown) => {
            if (err) reject(err);
            else resolve();
          });
        });

        let hospitalName: string | null = req.body.hospitalName ?? null;
        if (req.body.hospitalId && mongoose.isValidObjectId(req.body.hospitalId)) {
          const h = await HospitalModel.findById(req.body.hospitalId).select('name').lean();
          hospitalName = hospitalName || h?.name || null;
        }

        const doc = await HealthcareEstimateModel.create({
          userId: req.user!.id,
          mode: 'CUSTOM',
          serviceName: req.body.serviceName,
          category: req.body.category,
          city: req.body.city,
          hospitalId:
            req.body.hospitalId && mongoose.isValidObjectId(req.body.hospitalId)
              ? req.body.hospitalId
              : null,
          hospitalName,
          hospitalType: req.body.hospitalType,
          roomCategory: req.body.roomCategory,
          duration: req.body.duration ?? null,
          currency: 'INR',
          items: totals.items,
          subtotal: totals.subtotal,
          discount: totals.discount,
          confirmedInsuranceCoverage: totals.confirmedInsuranceCoverage,
          netEstimatedCost: totals.netEstimatedCost,
          outOfPocketEstimate: totals.outOfPocketEstimate,
          minimumEstimate: totals.outOfPocketEstimate,
          maximumEstimate: totals.outOfPocketEstimate,
          estimateStatus: 'USER_PROVIDED_ESTIMATE',
          dataSources: [
            {
              sourceName: 'User-Provided Manual Estimate',
              sourceType: 'USER_INPUT',
              verificationStatus: 'UNVERIFIED',
              lastVerifiedAt: null,
              lastUpdatedAt: new Date().toISOString(),
            },
          ],
          aiExplanation: req.body.aiExplanation ?? null,
        });
        savedEstimate = serializeEstimate(doc);
      }

      sendSuccess(res, savedEstimate ? 201 : 200, savedEstimate ? 'Custom estimate saved.' : 'Custom estimate calculated.', {
        calculation: {
          serviceName: req.body.serviceName,
          category: req.body.category,
          city: req.body.city,
          hospitalType: req.body.hospitalType,
          roomCategory: req.body.roomCategory,
          duration: req.body.duration ?? null,
          currency: 'INR',
          ...totals,
          estimateStatus: 'USER_PROVIDED_ESTIMATE',
          disclaimer: HEALTHCARE_COST_DISCLAIMER,
        },
        estimate: savedEstimate,
      });
    } catch (err) {
      next(err);
    }
  },
);

// Mode C — AI-Assisted Estimate (rate-limited, server-side OpenRouter + DB pricing grounding)
router.post(
  '/estimate/ai',
  aiLimiter,
  validate({ body: aiEstimateSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await runAiAssistedEstimate(req.body);
      sendSuccess(res, 200, 'AI-assisted estimate generated.', result);
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated patient saved estimates management
router.get('/estimates/my', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const docs = await HealthcareEstimateModel.find({ userId: req.user!.id })
      .sort({ updatedAt: -1 })
      .limit(50);
    sendSuccess(res, 200, 'Saved estimates retrieved.', {
      items: docs.map(serializeEstimate),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/estimate/:id', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await HealthcareEstimateModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Saved estimate not found.');
    sendSuccess(res, 200, 'Estimate retrieved.', {
      estimate: serializeEstimate(doc),
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/estimate/:id',
  authenticate,
  validate({ body: patchEstimateSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = assertValidObjectId(req.params.id);
      const doc = await HealthcareEstimateModel.findOne({ _id: id, userId: req.user!.id });
      if (!doc) throw new AppError(404, 'Saved estimate not found.');

      const itemsToCalc = req.body.items ?? doc.items;
      const discountToCalc = req.body.discount ?? doc.discount;
      const insToCalc = req.body.confirmedInsuranceCoverage ?? doc.confirmedInsuranceCoverage;

      const totals = calculateCustomTotals({
        items: itemsToCalc,
        discount: discountToCalc,
        confirmedInsuranceCoverage: insToCalc,
      });

      if (req.body.serviceName !== undefined) doc.serviceName = req.body.serviceName;
      if (req.body.category !== undefined) doc.category = req.body.category;
      if (req.body.city !== undefined) doc.city = req.body.city;
      if (req.body.hospitalName !== undefined) doc.hospitalName = req.body.hospitalName;
      if (req.body.hospitalType !== undefined) doc.hospitalType = req.body.hospitalType;
      if (req.body.roomCategory !== undefined) doc.roomCategory = req.body.roomCategory;
      if (req.body.duration !== undefined) doc.duration = req.body.duration;

      doc.items = totals.items;
      doc.subtotal = totals.subtotal;
      doc.discount = totals.discount;
      doc.confirmedInsuranceCoverage = totals.confirmedInsuranceCoverage;
      doc.netEstimatedCost = totals.netEstimatedCost;
      doc.outOfPocketEstimate = totals.outOfPocketEstimate;
      doc.minimumEstimate = totals.outOfPocketEstimate;
      doc.maximumEstimate = totals.outOfPocketEstimate;
      await doc.save();

      sendSuccess(res, 200, 'Estimate updated.', {
        estimate: serializeEstimate(doc),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/estimate/:id', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const deleted = await HealthcareEstimateModel.findOneAndDelete({
      _id: id,
      userId: req.user!.id,
    });
    if (!deleted) throw new AppError(404, 'Saved estimate not found.');
    sendSuccess(res, 200, 'Estimate deleted.');
  } catch (err) {
    next(err);
  }
});

router.post('/estimate/:id/pdf', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await HealthcareEstimateModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Saved estimate not found.');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="medonly-estimate-${doc._id.toString().slice(-6)}.pdf"`,
    );

    const pdf = new PDFDocument({ margin: 48 });
    pdf.pipe(res);

    pdf.fontSize(20).fillColor('#087B70').text('MedOnly — Healthcare Cost Estimate');
    pdf.moveDown(0.3);
    pdf.fontSize(10).fillColor('#667780').text('Better Healthcare. Smarter Decisions. Lower Costs.');
    pdf.moveDown(1);

    pdf.fontSize(13).fillColor('#172B3A').text(doc.serviceName);
    pdf.fontSize(10).fillColor('#4A5568').text(
      `Category: ${doc.category}  |  City: ${doc.city}  |  Hospital Type: ${doc.hospitalType.replace(/_/g, ' ')}  |  Room: ${doc.roomCategory.replace(/_/g, ' ')}`,
    );
    pdf.text(`Status: ${doc.estimateStatus.replace(/_/g, ' ')}  |  Updated: ${doc.updatedAt.toISOString().slice(0, 10)}`);
    if (doc.hospitalName) pdf.text(`Hospital: ${doc.hospitalName}`);
    pdf.moveDown(1);

    pdf.fontSize(12).fillColor('#172B3A').text('Itemized Expense Breakdown', { underline: true });
    pdf.moveDown(0.4);
    for (const item of doc.items) {
      pdf.fontSize(10).fillColor('#182B35').text(
        `${item.name} (${item.category}) — ${item.quantity} ${item.unit} x INR ${item.unitPrice.toFixed(2)} = INR ${item.total.toFixed(2)}`,
      );
      if (item.notes) {
        pdf.fontSize(9).fillColor('#667780').text(`   Note: ${item.notes}`);
      }
    }
    pdf.moveDown(0.8);

    pdf.fontSize(11).fillColor('#172B3A').text(`Subtotal: INR ${doc.subtotal.toFixed(2)}`);
    pdf.text(`Discount: INR ${doc.discount.toFixed(2)}`);
    pdf.text(`Net Estimated Cost: INR ${doc.netEstimatedCost.toFixed(2)}`);
    pdf.text(`Confirmed Insurance Coverage: INR ${doc.confirmedInsuranceCoverage.toFixed(2)}`);
    pdf.fontSize(13).fillColor('#0AA58F').text(`Estimated Out-of-Pocket Cost: INR ${doc.outOfPocketEstimate.toFixed(2)}`);
    pdf.moveDown(1);

    if (doc.aiExplanation) {
      pdf.fontSize(11).fillColor('#172B3A').text('Notes & Explanation', { underline: true });
      pdf.moveDown(0.2);
      pdf.fontSize(9).fillColor('#4A5568').text(doc.aiExplanation);
      pdf.moveDown(0.8);
    }

    pdf.fontSize(8).fillColor('#9A6012').text(`Disclaimer: ${HEALTHCARE_COST_DISCLAIMER}`);
    pdf.end();
  } catch (err) {
    next(err);
  }
});

export const healthcareCostRouter = router;
