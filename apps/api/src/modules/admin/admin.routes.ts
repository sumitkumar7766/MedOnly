import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { env } from '../../config/environment';
import { getDatabaseStatus } from '../../config/database';
import { UserModel } from '../../models/User.model';
import { HospitalModel } from '../../models/Hospital.model';
import { DoctorModel } from '../../models/Doctor.model';
import { TreatmentModel } from '../../models/Treatment.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { MedicineProductModel } from '../../models/Medicine.model';
import { MedicalBillModel } from '../../models/MedicalBill.model';
import { AdminAuditLogModel } from '../../models/AdminAuditLog.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import type { IntegrationStatusItem } from '@medonly/shared-types';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

router.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalPatients,
      totalAdmins,
      activeUsers,
      totalHospitals,
      verifiedHospitals,
      totalDoctors,
      totalTreatments,
      totalTreatmentPrices,
      totalMedicines,
      totalBillsAnalyzed,
      unverifiedHospitals,
      unverifiedPrices,
    ] = await Promise.all([
      UserModel.countDocuments({ role: 'PATIENT' }),
      UserModel.countDocuments({ role: 'ADMIN' }),
      UserModel.countDocuments({ isActive: true }),
      HospitalModel.countDocuments({ isActive: true }),
      HospitalModel.countDocuments({
        isActive: true,
        'provenance.verificationStatus': { $in: ['VERIFIED', 'HOSPITAL_PUBLISHED'] },
      }),
      DoctorModel.countDocuments({ isActive: true }),
      TreatmentModel.countDocuments({ isActive: true }),
      TreatmentCostRecordModel.countDocuments({ isActive: true }),
      MedicineProductModel.countDocuments({ isActive: true }),
      MedicalBillModel.countDocuments({ processingStatus: 'ANALYSIS_COMPLETED' }),
      HospitalModel.countDocuments({
        isActive: true,
        'provenance.verificationStatus': { $in: ['UNVERIFIED', 'DEMO_ILLUSTRATIVE'] },
      }),
      TreatmentCostRecordModel.countDocuments({
        isActive: true,
        'provenance.verificationStatus': { $in: ['UNVERIFIED', 'DEMO_ILLUSTRATIVE'] },
      }),
    ]);

    const dbStatus = getDatabaseStatus();
    const integrations: IntegrationStatusItem[] = [
      {
        name: 'MongoDB Database',
        category: 'DATABASE',
        configured: dbStatus.connected,
        provider: 'mongoose',
        statusMessage: `State: ${dbStatus.stateLabel}`,
      },
      {
        name: 'AI LLM Provider',
        category: 'LLM',
        configured: env.llm.configured,
        provider: env.llm.provider,
        statusMessage: env.llm.configured
          ? `Embedded in apps/api • Model: ${env.llm.model}`
          : 'Not configured — set OPENROUTER_API_KEY in apps/api/.env',
      },
      {
        name: 'OCR Document Provider',
        category: 'OCR',
        configured: env.ocrConfigured,
        provider: env.OCR_PROVIDER,
        statusMessage: env.ocrConfigured
          ? `Configured adapter: ${env.OCR_PROVIDER}`
          : 'Not configured (manual line-item entry active)',
      },
      {
        name: 'Bill File Storage',
        category: 'STORAGE',
        configured: true,
        provider: env.BILL_STORAGE_DRIVER,
        statusMessage:
          env.BILL_STORAGE_DRIVER === 'local'
            ? 'Private local filesystem storage'
            : `Bucket: ${env.OBJECT_STORAGE_BUCKET || 'unset'}`,
      },
      {
        name: 'SMTP Email Provider',
        category: 'EMAIL',
        configured: env.emailConfigured,
        provider: env.emailConfigured ? 'smtp' : 'none',
        statusMessage: env.emailConfigured
          ? 'Configured for password resets and alerts'
          : 'Not configured (dev logging only)',
      },
      {
        name: 'Hospital Directory Provider',
        category: 'HOSPITAL_DATA',
        configured: true,
        provider: env.HOSPITAL_DATA_PROVIDER,
        statusMessage:
          env.HOSPITAL_DATA_PROVIDER === 'manual'
            ? 'Managed MongoDB records only'
            : 'Overpass API adapter selected',
      },
      {
        name: 'Pharmacy Pricing Provider',
        category: 'PHARMACY_DATA',
        configured: env.PHARMACY_DATA_PROVIDER !== 'none',
        provider: env.PHARMACY_DATA_PROVIDER,
        statusMessage:
          env.PHARMACY_DATA_PROVIDER === 'none'
            ? 'No live pharmacy API connected'
            : 'Custom pharmacy adapter configured',
      },
    ];

    sendSuccess(res, 200, 'Admin overview retrieved.', {
      totalPatients,
      totalAdmins,
      activeUsers,
      totalHospitals,
      verifiedHospitals,
      totalDoctors,
      totalTreatments,
      totalTreatmentPrices,
      totalMedicines,
      totalBillsAnalyzed,
      unverifiedRecords: unverifiedHospitals + unverifiedPrices,
      integrations,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter: Record<string, unknown> = {};
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: rx }, { email: rx }];
    }
    const users = await UserModel.find(filter).sort({ createdAt: -1 }).limit(100);
    sendSuccess(res, 200, 'Users retrieved.', {
      items: users.map((u) => u.toPublicUser()),
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/users/:id/status',
  validate({ body: z.object({ isActive: z.boolean() }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await UserModel.findByIdAndUpdate(
        req.params.id,
        { $set: { isActive: req.body.isActive } },
        { new: true },
      );
      if (!user) throw new AppError(404, 'User not found.');
      await AdminAuditLogModel.create({
        actorId: req.user!.id,
        action: 'UPDATE_USER_STATUS',
        entityType: 'User',
        entityId: user._id.toString(),
        summary: `Set isActive=${req.body.isActive} for ${user.email}`,
      });
      sendSuccess(res, 200, 'User status updated.', { user: user.toPublicUser() });
    } catch (err) {
      next(err);
    }
  },
);

router.post('/hospitals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const nowIso = new Date().toISOString();
    const doc = await HospitalModel.create({
      ...req.body,
      provenance: {
        sourceName: req.body.sourceName || 'Admin Manual Entry',
        sourceType: 'ADMIN_ENTRY',
        verificationStatus: req.body.verificationStatus || 'UNVERIFIED',
        lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? nowIso : null,
        lastUpdatedAt: nowIso,
      },
    });
    await AdminAuditLogModel.create({
      actorId: req.user!.id,
      action: 'CREATE_HOSPITAL',
      entityType: 'Hospital',
      entityId: doc._id.toString(),
      summary: `Created hospital record: ${doc.name}`,
    });
    sendSuccess(res, 201, 'Hospital created.', { hospital: doc });
  } catch (err) {
    next(err);
  }
});

router.post('/treatments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await TreatmentModel.create(req.body);
    await AdminAuditLogModel.create({
      actorId: req.user!.id,
      action: 'CREATE_TREATMENT',
      entityType: 'Treatment',
      entityId: doc._id.toString(),
      summary: `Created treatment: ${doc.name} (${doc.code})`,
    });
    sendSuccess(res, 201, 'Treatment created.', { treatment: doc });
  } catch (err) {
    next(err);
  }
});

router.post('/pricing', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const nowIso = new Date().toISOString();
    const doc = await TreatmentCostRecordModel.create({
      ...req.body,
      provenance: {
        sourceName: req.body.sourceName || 'Admin Entry',
        sourceType: req.body.sourceType || 'ADMIN_ENTRY',
        verificationStatus: req.body.verificationStatus || 'UNVERIFIED',
        lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? nowIso : null,
        lastUpdatedAt: nowIso,
      },
    });
    await AdminAuditLogModel.create({
      actorId: req.user!.id,
      action: 'CREATE_COST_RECORD',
      entityType: 'TreatmentCostRecord',
      entityId: doc._id.toString(),
      summary: `Added cost record for treatment ${doc.treatmentId} in ${doc.city} (${doc.roomCategory})`,
    });
    sendSuccess(res, 201, 'Cost record created.', { record: doc });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const logs = await AdminAuditLogModel.find()
      .populate('actorId', 'fullName email')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(res, 200, 'Audit logs retrieved.', { items: logs });
  } catch (err) {
    next(err);
  }
});

export const adminRouter = router;
