import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import {
  ADMIN_ROLE_PERMISSIONS,
  requirePermission,
} from '../../middleware/adminPermission';
import { validate } from '../../middleware/validate';
import { env } from '../../config/environment';
import { getDatabaseStatus } from '../../config/database';
import { UserModel, type AdminSubRole } from '../../models/User.model';
import { SessionModel } from '../../models/Session.model';
import { HospitalModel } from '../../models/Hospital.model';
import { DoctorModel } from '../../models/Doctor.model';
import { SpecialtyModel } from '../../models/Specialty.model';
import { TreatmentModel } from '../../models/Treatment.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { MedicineProductModel } from '../../models/Medicine.model';
import { DataSourceModel } from '../../models/DataSource.model';
import { MedicalBillModel } from '../../models/MedicalBill.model';
import { ConversationModel } from '../../models/Conversation.model';
import { MessageModel } from '../../models/Message.model';
import { NotificationModel } from '../../models/Notification.model';
import { AdminAuditLogModel } from '../../models/AdminAuditLog.model';
import { PlatformSettingModel } from '../../models/PlatformSetting.model';
import {
  HospitalApplicationModel,
  HospitalAuditLogModel,
  HospitalDocumentModel,
} from '../../models/HospitalPortal.model';
import { hashPassword } from '../../utils/password';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import type { IntegrationStatusItem } from '@medonly/shared-types';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

function maskPhone(phone?: string): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `******${digits.slice(-4)}`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function audit(
  req: Request,
  action: string,
  entityType: string,
  summary: string,
  entityId?: string,
  metadata?: Record<string, unknown>,
) {
  await AdminAuditLogModel.create({
    actorId: req.user!.id,
    action,
    entityType,
    entityId,
    summary,
    metadata,
  });
}

// ============================================================================
// 1. OVERVIEW & REAL ANALYTICS
// ============================================================================
router.get(
  '/dashboard',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [
        totalPatients,
        activePatients,
        totalAdmins,
        activeUsers,
        totalHospitals,
        verifiedHospitals,
        totalDoctors,
        verifiedDoctors,
        totalSpecialties,
        totalTreatments,
        totalTreatmentPrices,
        totalMedicines,
        totalBillsUploaded,
        totalBillsAnalyzed,
        totalBillsFailed,
        totalConversations,
        totalAiMessages,
        emergencyEscalations,
        unverifiedHospitals,
        unverifiedDoctors,
        unverifiedPrices,
        unverifiedMedicines,
        recentLogs,
      ] = await Promise.all([
        UserModel.countDocuments({ role: 'PATIENT' }),
        UserModel.countDocuments({ role: 'PATIENT', isActive: true }),
        UserModel.countDocuments({ role: 'ADMIN' }),
        UserModel.countDocuments({ isActive: true }),
        HospitalModel.countDocuments({ isActive: true }),
        HospitalModel.countDocuments({
          isActive: true,
          'provenance.verificationStatus': { $in: ['VERIFIED', 'HOSPITAL_PUBLISHED'] },
        }),
        DoctorModel.countDocuments({ isActive: true }),
        DoctorModel.countDocuments({
          isActive: true,
          'provenance.verificationStatus': { $in: ['VERIFIED', 'HOSPITAL_PUBLISHED'] },
        }),
        SpecialtyModel.countDocuments({ isActive: true }),
        TreatmentModel.countDocuments({ isActive: true }),
        TreatmentCostRecordModel.countDocuments({ isActive: true }),
        MedicineProductModel.countDocuments({ isActive: true }),
        MedicalBillModel.countDocuments({}),
        MedicalBillModel.countDocuments({ processingStatus: 'ANALYSIS_COMPLETED' }),
        MedicalBillModel.countDocuments({ processingStatus: 'FAILED' }),
        ConversationModel.countDocuments({}),
        MessageModel.countDocuments({ role: 'assistant' }),
        MessageModel.countDocuments({ 'safetyMetadata.level': 'EMERGENCY' }),
        HospitalModel.countDocuments({
          isActive: true,
          'provenance.verificationStatus': { $in: ['UNVERIFIED', 'DEMO_ILLUSTRATIVE'] },
        }),
        DoctorModel.countDocuments({
          isActive: true,
          'provenance.verificationStatus': { $in: ['UNVERIFIED', 'DEMO_ILLUSTRATIVE'] },
        }),
        TreatmentCostRecordModel.countDocuments({
          isActive: true,
          'provenance.verificationStatus': { $in: ['UNVERIFIED', 'DEMO_ILLUSTRATIVE'] },
        }),
        MedicineProductModel.countDocuments({
          isActive: true,
          'provenance.verificationStatus': { $in: ['UNVERIFIED', 'DEMO_ILLUSTRATIVE'] },
        }),
        AdminAuditLogModel.find()
          .populate('actorId', 'fullName email')
          .sort({ createdAt: -1 })
          .limit(8)
          .lean(),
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
        activePatients,
        totalAdmins,
        activeUsers,
        totalHospitals,
        verifiedHospitals,
        totalDoctors,
        verifiedDoctors,
        totalSpecialties,
        totalTreatments,
        totalTreatmentPrices,
        totalMedicines,
        totalBillsUploaded,
        totalBillsAnalyzed,
        totalBillsFailed,
        totalConversations,
        totalAiMessages,
        emergencyEscalations,
        unverifiedRecords:
          unverifiedHospitals + unverifiedDoctors + unverifiedPrices + unverifiedMedicines,
        integrations,
        recentActivity: recentLogs,
      });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/analytics/trends',
  requirePermission('analytics.view'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const days = Math.min(Math.max(Number(req.query.days || 14), 7), 90);
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const groupByDay = async (model: typeof UserModel | typeof ConversationModel | typeof MedicalBillModel, extra: Record<string, unknown> = {}) => {
        const rows = await (model as typeof UserModel).aggregate([
          { $match: { createdAt: { $gte: since }, ...extra } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ]);
        return rows as Array<{ _id: string; count: number }>;
      };

      const [patients, conversations, bills] = await Promise.all([
        groupByDay(UserModel, { role: 'PATIENT' }),
        groupByDay(ConversationModel),
        groupByDay(MedicalBillModel),
      ]);

      sendSuccess(res, 200, 'Analytics trends retrieved.', {
        days,
        patients,
        conversations,
        bills,
      });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/analytics/distributions',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [
        hospitalsByLocality,
        doctorsBySpecialty,
        billsByStatus,
        verificationBreakdown,
        pharmacyCount,
        notificationsCount,
      ] = await Promise.all([
        HospitalModel.aggregate([
          { $match: { isActive: true } },
          { $group: { _id: { $ifNull: ['$locality', '$city'] }, count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ]),
        DoctorModel.aggregate([
          { $match: { isActive: true } },
          { $group: { _id: '$specialty', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ]),
        MedicalBillModel.aggregate([
          { $group: { _id: '$processingStatus', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        HospitalModel.aggregate([
          { $match: { isActive: true } },
          { $group: { _id: '$provenance.verificationStatus', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        DataSourceModel.countDocuments({ sourceType: 'PHARMACY_PRICE_FEED' }),
        NotificationModel.countDocuments({}),
      ]);

      sendSuccess(res, 200, 'Analytics distributions retrieved.', {
        defaultLocation: 'Bhopal, Madhya Pradesh, India',
        currency: 'INR',
        hospitalsByLocality,
        doctorsBySpecialty,
        billsByStatus,
        verificationBreakdown,
        pharmacyCount,
        notificationsCount,
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 2. PATIENT / USER MANAGEMENT (Phone Masked, No Private Medical Data)
// ============================================================================
router.get(
  '/users',
  requirePermission('users.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = Math.max(Number(req.query.page || 1), 1);
      const limit = Math.min(Math.max(Number(req.query.limit || 25), 1), 100);
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const filter: Record<string, unknown> = {};

      if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        filter.$or = [{ fullName: rx }, { email: rx }];
      }
      if (req.query.role === 'PATIENT' || req.query.role === 'ADMIN') {
        filter.role = req.query.role;
      }
      if (req.query.status === 'active') filter.isActive = true;
      if (req.query.status === 'suspended') filter.isActive = false;

      const [users, total] = await Promise.all([
        UserModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        UserModel.countDocuments(filter),
      ]);

      sendSuccess(res, 200, 'Users retrieved.', {
        items: users.map((u) => {
          const pub = u.toPublicUser();
          return {
            ...pub,
            phone: maskPhone(pub.phone),
            adminRole: u.adminRole,
          };
        }),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/users/:id',
  requirePermission('users.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await UserModel.findById(req.params.id);
      if (!user) throw new AppError(404, 'User not found.');
      const activeSessions = await SessionModel.countDocuments({
        userId: user._id,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      });
      const pub = user.toPublicUser();
      sendSuccess(res, 200, 'User profile retrieved.', {
        user: { ...pub, phone: maskPhone(pub.phone), adminRole: user.adminRole },
        activeSessions,
        privacyNotice: 'Medical conversations and bill contents are excluded by default.',
      });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/users/:id/status',
  requirePermission('users.suspend'),
  validate({ body: z.object({ isActive: z.boolean(), reason: z.string().max(300).optional() }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const target = await UserModel.findById(req.params.id);
      if (!target) throw new AppError(404, 'User not found.');

      // Protect last active Super Admin
      if (target.role === 'ADMIN' && (!target.adminRole || target.adminRole === 'SUPER_ADMIN') && !req.body.isActive) {
        const superCount = await UserModel.countDocuments({
          role: 'ADMIN',
          isActive: true,
          $or: [{ adminRole: 'SUPER_ADMIN' }, { adminRole: { $exists: false } }, { adminRole: null }],
        });
        if (superCount <= 1) {
          throw new AppError(400, 'Cannot deactivate the last active Super Admin account.');
        }
      }

      target.isActive = req.body.isActive;
      await target.save();

      if (!req.body.isActive) {
        await SessionModel.updateMany(
          { userId: target._id, revokedAt: null },
          { $set: { revokedAt: new Date() } },
        );
      }

      await audit(
        req,
        req.body.isActive ? 'REACTIVATE_USER' : 'SUSPEND_USER',
        'User',
        `${req.body.isActive ? 'Reactivated' : 'Suspended'} ${target.email}${req.body.reason ? ` (${req.body.reason})` : ''}`,
        target._id.toString(),
      );
      sendSuccess(res, 200, 'User status updated.', { user: target.toPublicUser() });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/users/:id/revoke-sessions',
  requirePermission('users.suspend'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await SessionModel.updateMany(
        { userId: req.params.id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      await audit(req, 'REVOKE_SESSIONS', 'User', `Revoked ${result.modifiedCount} active session(s)`, String(req.params.id));
      sendSuccess(res, 200, 'Active sessions revoked.', { revokedCount: result.modifiedCount });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 3. HOSPITALS CMS
// ============================================================================
router.get(
  '/hospitals',
  requirePermission('hospitals.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const filter: Record<string, unknown> = {};
      if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        filter.$or = [{ name: rx }, { city: rx }, { state: rx }];
      }
      if (req.query.verificationStatus && typeof req.query.verificationStatus === 'string') {
        filter['provenance.verificationStatus'] = req.query.verificationStatus;
      }
      const items = await HospitalModel.find(filter).sort({ updatedAt: -1 }).limit(100).lean();
      sendSuccess(res, 200, 'Hospitals retrieved.', {
        items: items.map((h) => ({ ...h, id: h._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/hospitals',
  requirePermission('hospitals.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const nowIso = new Date().toISOString();
      const doc = await HospitalModel.create({
        name: req.body.name,
        hospitalType: req.body.hospitalType || 'PRIVATE',
        address: req.body.address,
        locality: req.body.locality,
        city: req.body.city,
        state: req.body.state,
        pincode: req.body.pincode,
        specialties: Array.isArray(req.body.specialties) ? req.body.specialties : [],
        facilities: Array.isArray(req.body.facilities) ? req.body.facilities : [],
        emergencyAvailable: Boolean(req.body.emergencyAvailable),
        phone: req.body.phone,
        website: req.body.website,
        isActive: req.body.isActive ?? true,
        provenance: {
          sourceName: req.body.sourceName || 'Admin Manual Entry',
          sourceType: 'ADMIN_ENTRY',
          sourceUrl: req.body.sourceUrl,
          verificationStatus: req.body.verificationStatus || 'UNVERIFIED',
          lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? nowIso : null,
          lastUpdatedAt: nowIso,
        },
      });
      await audit(req, 'CREATE_HOSPITAL', 'Hospital', `Created hospital: ${doc.name}`, doc._id.toString());
      sendSuccess(res, 201, 'Hospital created.', { hospital: { ...doc.toObject(), id: doc._id.toString() } });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/hospitals/:id',
  requirePermission('hospitals.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hospital = await HospitalModel.findById(req.params.id);
      if (!hospital) throw new AppError(404, 'Hospital not found.');
      const allowed = ['name', 'hospitalType', 'address', 'locality', 'city', 'state', 'pincode', 'specialties', 'facilities', 'emergencyAvailable', 'phone', 'website', 'isActive'];
      for (const k of allowed) {
        if (req.body[k] !== undefined) {
          (hospital as unknown as Record<string, unknown>)[k] = req.body[k];
        }
      }
      hospital.provenance = {
        ...hospital.provenance,
        lastUpdatedAt: new Date().toISOString(),
        ...(req.body.sourceName ? { sourceName: req.body.sourceName } : {}),
      };
      await hospital.save();
      await audit(req, 'UPDATE_HOSPITAL', 'Hospital', `Updated hospital: ${hospital.name}`, hospital._id.toString());
      sendSuccess(res, 200, 'Hospital updated.', { hospital: { ...hospital.toObject(), id: hospital._id.toString() } });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/hospitals/:id/verify',
  requirePermission('hospitals.verify'),
  validate({
    body: z.object({
      status: z.enum(['VERIFIED', 'HOSPITAL_PUBLISHED', 'UNVERIFIED', 'DEMO_ILLUSTRATIVE']),
      notes: z.string().max(400).optional(),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hospital = await HospitalModel.findById(req.params.id);
      if (!hospital) throw new AppError(404, 'Hospital not found.');
      const nowIso = new Date().toISOString();
      hospital.provenance = {
        ...hospital.provenance,
        verificationStatus: req.body.status,
        lastVerifiedAt: req.body.status === 'VERIFIED' || req.body.status === 'HOSPITAL_PUBLISHED' ? nowIso : null,
        lastUpdatedAt: nowIso,
      };
      await hospital.save();
      await audit(req, 'VERIFY_HOSPITAL', 'Hospital', `Set ${hospital.name} -> ${req.body.status}`, hospital._id.toString(), { notes: req.body.notes });
      sendSuccess(res, 200, 'Hospital verification updated.', { hospital });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  '/hospitals/:id',
  requirePermission('hospitals.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const h = await HospitalModel.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
      if (!h) throw new AppError(404, 'Hospital not found.');
      await audit(req, 'ARCHIVE_HOSPITAL', 'Hospital', `Archived hospital: ${h.name}`, h._id.toString());
      sendSuccess(res, 200, 'Hospital archived.');
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 4. DOCTORS CMS
// ============================================================================
router.get(
  '/doctors',
  requirePermission('doctors.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const filter: Record<string, unknown> = {};
      if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        filter.$or = [{ fullName: rx }, { specialty: rx }, { city: rx }];
      }
      const items = await DoctorModel.find(filter).sort({ updatedAt: -1 }).limit(100).lean();
      sendSuccess(res, 200, 'Doctors retrieved.', {
        items: items.map((d) => ({ ...d, id: d._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/doctors',
  requirePermission('doctors.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const nowIso = new Date().toISOString();
      const doc = await DoctorModel.create({
        fullName: req.body.fullName,
        specialty: req.body.specialty,
        qualifications: Array.isArray(req.body.qualifications) ? req.body.qualifications : [],
        experienceYears: req.body.experienceYears ?? null,
        city: req.body.city,
        state: req.body.state,
        consultationFee: req.body.consultationFee ?? null,
        registrationNumber: req.body.registrationNumber,
        consultationType: req.body.consultationType || ['IN_PERSON'],
        languages: req.body.languages || ['English'],
        provenance: {
          sourceName: req.body.sourceName || 'Admin Manual Entry',
          sourceType: 'ADMIN_ENTRY',
          verificationStatus: req.body.verificationStatus || 'UNVERIFIED',
          lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? nowIso : null,
          lastUpdatedAt: nowIso,
        },
      });
      await audit(req, 'CREATE_DOCTOR', 'Doctor', `Created doctor: ${doc.fullName}`, doc._id.toString());
      sendSuccess(res, 201, 'Doctor created.', { doctor: { ...doc.toObject(), id: doc._id.toString() } });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/doctors/:id/verify',
  requirePermission('doctors.verify'),
  validate({
    body: z.object({
      status: z.enum(['VERIFIED', 'UNVERIFIED', 'DEMO_ILLUSTRATIVE']),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await DoctorModel.findById(req.params.id);
      if (!doc) throw new AppError(404, 'Doctor not found.');
      const nowIso = new Date().toISOString();
      doc.provenance = {
        ...doc.provenance,
        verificationStatus: req.body.status,
        lastVerifiedAt: req.body.status === 'VERIFIED' ? nowIso : null,
        lastUpdatedAt: nowIso,
      };
      await doc.save();
      await audit(req, 'VERIFY_DOCTOR', 'Doctor', `Set ${doc.fullName} -> ${req.body.status}`, doc._id.toString());
      sendSuccess(res, 200, 'Doctor verification updated.', { doctor: doc });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  '/doctors/:id',
  requirePermission('doctors.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await DoctorModel.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
      if (!doc) throw new AppError(404, 'Doctor not found.');
      await audit(req, 'ARCHIVE_DOCTOR', 'Doctor', `Archived doctor: ${doc.fullName}`, doc._id.toString());
      sendSuccess(res, 200, 'Doctor archived.');
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 5. SPECIALTIES CMS
// ============================================================================
router.get(
  '/specialties',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await SpecialtyModel.find().sort({ displayOrder: 1, name: 1 }).lean();
      sendSuccess(res, 200, 'Specialties retrieved.', {
        items: items.map((s) => ({ ...s, id: s._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/specialties',
  requirePermission('specialties.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await SpecialtyModel.create(req.body);
      await audit(req, 'CREATE_SPECIALTY', 'Specialty', `Created specialty: ${doc.name}`, doc._id.toString());
      sendSuccess(res, 201, 'Specialty created.', { specialty: { ...doc.toObject(), id: doc._id.toString() } });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  '/specialties/:id',
  requirePermission('specialties.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await SpecialtyModel.findByIdAndDelete(req.params.id);
      if (!doc) throw new AppError(404, 'Specialty not found.');
      await audit(req, 'DELETE_SPECIALTY', 'Specialty', `Deleted specialty: ${doc.name}`, doc._id.toString());
      sendSuccess(res, 200, 'Specialty deleted.');
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 6. TREATMENT CATALOG & PRICING CMS
// ============================================================================
router.get(
  '/treatments',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await TreatmentModel.find().sort({ name: 1 }).lean();
      sendSuccess(res, 200, 'Treatments retrieved.', {
        items: items.map((t) => ({ ...t, id: t._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/treatments',
  requirePermission('treatments.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await TreatmentModel.create(req.body);
      await audit(req, 'CREATE_TREATMENT', 'Treatment', `Created treatment: ${doc.name} (${doc.code})`, doc._id.toString());
      sendSuccess(res, 201, 'Treatment created.', { treatment: { ...doc.toObject(), id: doc._id.toString() } });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/pricing',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await TreatmentCostRecordModel.find()
        .populate('treatmentId', 'name code category')
        .populate('hospitalId', 'name city')
        .sort({ updatedAt: -1 })
        .limit(100)
        .lean();
      sendSuccess(res, 200, 'Treatment pricing retrieved.', {
        items: items.map((r) => ({ ...r, id: r._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/pricing',
  requirePermission('pricing.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const nowIso = new Date().toISOString();
      const doc = await TreatmentCostRecordModel.create({
        treatmentId: req.body.treatmentId,
        hospitalId: req.body.hospitalId || null,
        city: req.body.city,
        state: req.body.state,
        roomCategory: req.body.roomCategory,
        minimumCost: Number(req.body.minimumCost),
        maximumCost: Number(req.body.maximumCost),
        currency: req.body.currency || 'INR',
        pricingType: req.body.pricingType || 'ESTIMATED',
        costComponents: req.body.costComponents || [],
        excludedComponents: req.body.excludedComponents || [],
        provenance: {
          sourceName: req.body.sourceName || 'Admin Entry',
          sourceType: req.body.sourceType || 'ADMIN_ENTRY',
          verificationStatus: req.body.verificationStatus || 'UNVERIFIED',
          lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? nowIso : null,
          lastUpdatedAt: nowIso,
        },
      });
      await audit(req, 'CREATE_COST_RECORD', 'TreatmentCostRecord', `Added pricing in ${doc.city} (${doc.roomCategory})`, doc._id.toString());
      sendSuccess(res, 201, 'Pricing record created.', { record: doc });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/pricing/:id/approve',
  requirePermission('pricing.approve'),
  validate({
    body: z.object({
      status: z.enum(['VERIFIED', 'HOSPITAL_PUBLISHED', 'UNVERIFIED', 'DEMO_ILLUSTRATIVE']),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await TreatmentCostRecordModel.findById(req.params.id);
      if (!record) throw new AppError(404, 'Pricing record not found.');
      const nowIso = new Date().toISOString();
      record.provenance = {
        ...record.provenance,
        verificationStatus: req.body.status,
        lastVerifiedAt: req.body.status === 'VERIFIED' || req.body.status === 'HOSPITAL_PUBLISHED' ? nowIso : null,
        lastUpdatedAt: nowIso,
      };
      await record.save();
      await audit(req, 'APPROVE_PRICING', 'TreatmentCostRecord', `Set pricing status -> ${req.body.status}`, record._id.toString());
      sendSuccess(res, 200, 'Pricing record updated.', { record });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 7. MEDICINE CATALOG & DATA SOURCES
// ============================================================================
router.get(
  '/medicines',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await MedicineProductModel.find().sort({ updatedAt: -1 }).limit(100).lean();
      sendSuccess(res, 200, 'Medicines retrieved.', {
        items: items.map((m) => ({ ...m, id: m._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/medicines',
  requirePermission('medicines.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const nowIso = new Date().toISOString();
      const medId =
        typeof req.body.medicineId === 'string' && req.body.medicineId.trim()
          ? req.body.medicineId.trim()
          : `MED-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const doc = await MedicineProductModel.create({
        medicineId: medId,
        brandName: req.body.brandName,
        genericName: req.body.genericName,
        activeIngredients: Array.isArray(req.body.activeIngredients)
          ? req.body.activeIngredients
          : [],
        dosageForm: req.body.dosageForm || 'Tablet',
        route: req.body.route || 'Oral',
        releaseType: req.body.releaseType || 'IMMEDIATE',
        packSize: Number(req.body.packSize) || 10,
        packUnit: req.body.packUnit || 'tablets',
        manufacturer: req.body.manufacturer || 'Unknown',
        price: req.body.price !== undefined && req.body.price !== null && req.body.price !== '' ? Number(req.body.price) : null,
        currency: req.body.currency || 'INR',
        provenance: {
          sourceName: req.body.sourceName || 'Admin Manual Entry',
          sourceType: 'ADMIN_ENTRY',
          verificationStatus: req.body.verificationStatus || 'UNVERIFIED',
          lastVerifiedAt: null,
          lastUpdatedAt: nowIso,
        },
      });
      await audit(req, 'CREATE_MEDICINE', 'MedicineProduct', `Added medicine: ${doc.brandName}`, doc._id.toString());
      sendSuccess(res, 201, 'Medicine added.', { medicine: { ...doc.toObject(), id: doc._id.toString() } });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/data-sources',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await DataSourceModel.find().sort({ createdAt: -1 }).lean();
      sendSuccess(res, 200, 'Data sources retrieved.', {
        items: items.map((s) => ({ ...s, id: s._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/data-sources',
  requirePermission('sources.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await DataSourceModel.create(req.body);
      await audit(req, 'CREATE_DATA_SOURCE', 'DataSource', `Added source: ${doc.name}`, doc._id.toString());
      sendSuccess(res, 201, 'Data source created.', { source: { ...doc.toObject(), id: doc._id.toString() } });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 8. DATA VERIFICATION QUEUE
// ============================================================================
router.get(
  '/verification-queue',
  requirePermission('analytics.view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const filter = {
        isActive: true,
        'provenance.verificationStatus': { $in: ['UNVERIFIED', 'DEMO_ILLUSTRATIVE'] },
      };
      const [hospitals, doctors, pricing, medicines] = await Promise.all([
        HospitalModel.find(filter).limit(30).lean(),
        DoctorModel.find(filter).limit(30).lean(),
        TreatmentCostRecordModel.find(filter).populate('treatmentId', 'name').limit(30).lean(),
        MedicineProductModel.find(filter).limit(30).lean(),
      ]);

      sendSuccess(res, 200, 'Verification queue retrieved.', {
        hospitals: hospitals.map((h) => ({ id: h._id.toString(), name: h.name, city: h.city, status: h.provenance.verificationStatus })),
        doctors: doctors.map((d) => ({ id: d._id.toString(), name: d.fullName, specialty: d.specialty, status: d.provenance.verificationStatus })),
        pricing: pricing.map((p) => ({
          id: p._id.toString(),
          label: `${(p.treatmentId as { name?: string })?.name || 'Treatment'} — ${p.city} (${p.roomCategory})`,
          range: `₹${p.minimumCost} – ₹${p.maximumCost}`,
          status: p.provenance.verificationStatus,
        })),
        medicines: medicines.map((m) => ({ id: m._id.toString(), name: m.brandName, generic: m.genericName, status: m.provenance.verificationStatus })),
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 9. BILL ANALYSIS JOB MONITORING (Metadata ONLY — No Private Bill Content!)
// ============================================================================
router.get(
  '/bills/jobs',
  requirePermission('bills.monitor'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const jobs = await MedicalBillModel.find()
        .select('fileType fileSize processingStatus ocrProviderUsed processingError createdAt updatedAt')
        .sort({ updatedAt: -1 })
        .limit(100)
        .lean();

      const summary = {
        total: jobs.length,
        completed: jobs.filter((j) => j.processingStatus === 'ANALYSIS_COMPLETED').length,
        failed: jobs.filter((j) => j.processingStatus === 'FAILED').length,
        pending: jobs.filter((j) => ['UPLOADED', 'QUEUED', 'PROCESSING'].includes(j.processingStatus)).length,
        ocrProvider: env.OCR_PROVIDER,
        ocrConfigured: env.ocrConfigured,
      };

      sendSuccess(res, 200, 'Bill job monitoring retrieved.', {
        summary,
        items: jobs.map((j) => ({
          id: j._id.toString(),
          fileType: j.fileType,
          fileSize: j.fileSize,
          processingStatus: j.processingStatus,
          ocrProviderUsed: j.ocrProviderUsed ?? null,
          processingError: j.processingError ?? null,
          createdAt: j.createdAt,
          updatedAt: j.updatedAt,
        })),
        privacyNotice: 'Patient names, OCR text, and bill items are masked from operational job views.',
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/bills/jobs/:id/retry',
  requirePermission('bills.monitor'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = await MedicalBillModel.findById(req.params.id);
      if (!job) throw new AppError(404, 'Bill job not found.');
      if (job.processingStatus !== 'FAILED') {
        throw new AppError(400, 'Only FAILED jobs can be queued for retry.');
      }
      job.processingStatus = 'QUEUED';
      job.processingError = null;
      await job.save();
      await audit(req, 'RETRY_BILL_JOB', 'MedicalBill', `Re-queued failed bill job ${job._id.toString()}`, job._id.toString());
      sendSuccess(res, 200, 'Job queued for retry.', { id: job._id.toString(), status: job.processingStatus });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 10. AI ASSISTANT MONITORING (Aggregate Only — Secrets Masked!)
// ============================================================================
router.get(
  '/ai/monitoring',
  requirePermission('ai.monitor'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [conversations, userMessages, assistantMessages, emergencyCount] = await Promise.all([
        ConversationModel.countDocuments({}),
        MessageModel.countDocuments({ role: 'user' }),
        MessageModel.countDocuments({ role: 'assistant' }),
        MessageModel.countDocuments({ 'safetyMetadata.level': 'EMERGENCY' }),
      ]);

      sendSuccess(res, 200, 'AI monitoring metrics retrieved.', {
        provider: {
          name: env.llm.provider,
          configured: env.llm.configured,
          model: env.llm.model || null,
          fallbackModel: env.llm.fallbackModel || null,
          apiKeyStatus: env.llm.configured ? 'CONFIGURED (MASKED)' : 'NOT SET',
        },
        totals: {
          conversations,
          userMessages,
          assistantMessages,
          emergencyEscalations: emergencyCount,
        },
        privacyNotice: 'Aggregate operational metrics only; private patient chat transcripts are excluded.',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 11. NOTIFICATIONS BROADCAST CMS
// ============================================================================
router.get(
  '/notifications',
  requirePermission('notifications.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await NotificationModel.find().sort({ createdAt: -1 }).limit(60).lean();
      sendSuccess(res, 200, 'Recent notifications retrieved.', {
        items: items.map((n) => ({ ...n, id: n._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/notifications/send',
  requirePermission('notifications.manage'),
  validate({
    body: z.object({
      title: z.string().trim().min(2).max(140),
      message: z.string().trim().min(2).max(500),
      category: z.enum(['BILL_STATUS', 'BUDGET', 'SAVED_ITEM', 'SECURITY', 'ACCOUNT', 'SYSTEM']).default('SYSTEM'),
      target: z.enum(['ALL_PATIENTS']).default('ALL_PATIENTS'),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const patients = await UserModel.find({ role: 'PATIENT', isActive: true }).select('_id').lean();
      if (patients.length > 0) {
        await NotificationModel.insertMany(
          patients.map((p) => ({
            userId: p._id,
            category: req.body.category,
            title: req.body.title,
            message: req.body.message,
          })),
        );
      }
      await audit(req, 'BROADCAST_NOTIFICATION', 'Notification', `Sent "${req.body.title}" to ${patients.length} patient(s)`);
      sendSuccess(res, 201, `Notification sent to ${patients.length} patient(s).`, { recipientCount: patients.length });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 12. ADMINISTRATORS & ROLES (Super Admin Only)
// ============================================================================
router.get(
  '/administrators',
  requirePermission('administrators.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const admins = await UserModel.find({ role: 'ADMIN' }).sort({ createdAt: -1 });
      sendSuccess(res, 200, 'Administrators retrieved.', {
        roles: ADMIN_ROLE_PERMISSIONS,
        items: admins.map((a) => ({
          ...a.toPublicUser(),
          adminRole: a.adminRole || 'SUPER_ADMIN',
          permissions: a.permissions || [],
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/administrators',
  requirePermission('administrators.manage'),
  validate({
    body: z.object({
      fullName: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email(),
      password: z.string().min(10).max(128),
      adminRole: z.enum([
        'SUPER_ADMIN',
        'OPERATIONS_ADMIN',
        'DATA_MANAGER',
        'BILLING_ADMIN',
        'CONTENT_MANAGER',
        'ANALYST',
      ]),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const exists = await UserModel.findOne({ email: req.body.email }).lean();
      if (exists) throw new AppError(409, 'An account with this email already exists.');
      const passwordHash = await hashPassword(req.body.password);
      const admin = await UserModel.create({
        fullName: req.body.fullName,
        email: req.body.email,
        passwordHash,
        role: 'ADMIN',
        adminRole: req.body.adminRole as AdminSubRole,
        isEmailVerified: true,
        isActive: true,
      });
      await audit(req, 'CREATE_ADMIN', 'User', `Provisioned ${req.body.adminRole} admin: ${admin.email}`, admin._id.toString());
      sendSuccess(res, 201, 'Administrator provisioned.', {
        admin: { ...admin.toPublicUser(), adminRole: admin.adminRole },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 13. IMMUTABLE AUDIT LOGS
// ============================================================================
router.get(
  '/audit-logs',
  requirePermission('audit.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filter: Record<string, unknown> = {};
      if (req.query.entityType && typeof req.query.entityType === 'string') {
        filter.entityType = req.query.entityType;
      }
      if (req.query.action && typeof req.query.action === 'string') {
        filter.action = new RegExp(escapeRegex(req.query.action), 'i');
      }
      const logs = await AdminAuditLogModel.find(filter)
        .populate('actorId', 'fullName email adminRole')
        .sort({ createdAt: -1 })
        .limit(150)
        .lean();
      sendSuccess(res, 200, 'Audit logs retrieved.', {
        items: logs.map((l) => ({ ...l, id: l._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 14. PLATFORM SETTINGS (Super Admin Only — Zero Secrets Stored)
// ============================================================================
router.get(
  '/settings',
  requirePermission('administrators.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      let settings = await PlatformSettingModel.findOne({ key: 'global' });
      if (!settings) {
        settings = await PlatformSettingModel.create({ key: 'global' });
      }
      sendSuccess(res, 200, 'Platform settings retrieved.', { settings });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/settings',
  requirePermission('administrators.manage'),
  validate({
    body: z.object({
      brandName: z.string().min(2).max(60).optional(),
      tagline: z.string().max(200).optional(),
      maintenanceMode: z.boolean().optional(),
      dataRetentionDays: z.number().int().min(30).max(3650).optional(),
      sessionMaxMinutes: z.number().int().min(5).max(120).optional(),
      featureFlags: z
        .object({
          aiAssistant: z.boolean().optional(),
          billAnalyzer: z.boolean().optional(),
          medicineOptimizer: z.boolean().optional(),
          costEstimator: z.boolean().optional(),
          hospitalDiscovery: z.boolean().optional(),
        })
        .optional(),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      let settings = await PlatformSettingModel.findOne({ key: 'global' });
      if (!settings) settings = await PlatformSettingModel.create({ key: 'global' });

      if (req.body.brandName !== undefined) settings.brandName = req.body.brandName;
      if (req.body.tagline !== undefined) settings.tagline = req.body.tagline;
      if (req.body.maintenanceMode !== undefined) settings.maintenanceMode = req.body.maintenanceMode;
      if (req.body.dataRetentionDays !== undefined) settings.dataRetentionDays = req.body.dataRetentionDays;
      if (req.body.sessionMaxMinutes !== undefined) settings.sessionMaxMinutes = req.body.sessionMaxMinutes;
      if (req.body.featureFlags) {
        settings.featureFlags = { ...settings.featureFlags, ...req.body.featureFlags };
      }
      settings.updatedBy = req.user!.id;
      await settings.save();

      await audit(req, 'UPDATE_SETTINGS', 'PlatformSetting', 'Updated global platform settings', settings._id.toString());
      sendSuccess(res, 200, 'Platform settings saved.', { settings });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 15. HOSPITAL ONBOARDING APPLICATIONS (Admin Verification Workflow)
// ============================================================================
const PRIVATE_HOSPITAL_DOC_DIR =
  process.env.VERCEL === '1'
    ? '/tmp/medonly-private-hospital-docs'
    : path.resolve(process.cwd(), './storage/private-hospital-docs');

router.get(
  '/hospital-applications',
  requirePermission('hospitals.verify'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filter: Record<string, unknown> = {};
      if (req.query.status && typeof req.query.status === 'string') {
        filter.status = req.query.status;
      }
      if (req.query.q && typeof req.query.q === 'string') {
        const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
        filter.$or = [{ applicationId: rx }, { 'representative.fullName': rx }, { 'representative.officialEmail': rx }];
      }
      const apps = await HospitalApplicationModel.find(filter)
        .populate('hospitalId', 'name hospitalType city state locality pincode publicationStatus')
        .sort({ updatedAt: -1 })
        .limit(100)
        .lean();

      const items = await Promise.all(
        apps.map(async (a) => {
          const docCount = await HospitalDocumentModel.countDocuments({ applicationId: a._id });
          return {
            id: a._id.toString(),
            applicationId: a.applicationId,
            status: a.status,
            emailVerified: a.emailVerified,
            mobileVerified: a.mobileVerified,
            documentCount: docCount,
            representative: a.representative,
            submittedAt: a.submittedAt,
            createdAt: a.createdAt,
            updatedAt: a.updatedAt,
            hospital: a.hospitalId,
          };
        }),
      );
      sendSuccess(res, 200, 'Hospital applications retrieved.', { items });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/hospital-applications/:id',
  requirePermission('hospitals.verify'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findById(req.params.id)
        .select('+internalNotes')
        .populate('hospitalId')
        .populate('submittedByUserId', 'fullName email phone isEmailVerified isPhoneVerified')
        .lean();
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      const documents = await HospitalDocumentModel.find({ applicationId: appDoc._id })
        .select('documentType documentNumber issuingAuthority issueDate expiryDate originalFileName mimeType fileSize reviewStatus reviewNote createdAt')
        .lean();

      sendSuccess(res, 200, 'Hospital application detail retrieved.', {
        application: { ...appDoc, id: appDoc._id.toString() },
        documents: documents.map((d) => ({ ...d, id: d._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/hospital-applications/:id/approve',
  requirePermission('hospitals.verify'),
  validate({ body: z.object({ note: z.string().max(1000).optional(), internalNote: z.string().max(1000).optional() }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findById(req.params.id).select('+internalNotes');
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      const prev = appDoc.status;
      appDoc.status = 'APPROVED';
      appDoc.approvedAt = new Date();
      appDoc.rejectionReason = null;
      appDoc.correctionFields = [];
      appDoc.assignedReviewerId = new mongoose.Types.ObjectId(req.user!.id);
      if (req.body.note) appDoc.publicNotes = req.body.note;
      if (req.body.internalNote) appDoc.internalNotes = req.body.internalNote;
      appDoc.reviewHistory.push({
        action: 'APPROVED',
        actorId: new mongoose.Types.ObjectId(req.user!.id),
        actorRole: 'ADMIN',
        fromStatus: prev,
        toStatus: 'APPROVED',
        note: req.body.note || 'Approved by MedOnly admin.',
        createdAt: new Date(),
      });
      await appDoc.save();

      const nowIso = new Date().toISOString();
      await HospitalModel.findByIdAndUpdate(appDoc.hospitalId, {
        $set: {
          publicationStatus: 'PUBLISHED',
          'provenance.verificationStatus': 'VERIFIED',
          'provenance.lastVerifiedAt': nowIso,
          'provenance.lastUpdatedAt': nowIso,
        },
      });
      await HospitalDocumentModel.updateMany(
        { applicationId: appDoc._id },
        { $set: { reviewStatus: 'APPROVED' } },
      );

      await HospitalAuditLogModel.create({
        hospitalId: appDoc.hospitalId,
        applicationId: appDoc._id,
        actorId: req.user!.id,
        action: 'APPLICATION_APPROVED',
        summary: `Application ${appDoc.applicationId} approved and published.`,
      });
      await audit(req, 'APPROVE_HOSPITAL_APPLICATION', 'HospitalApplication', `Approved ${appDoc.applicationId}`, appDoc._id.toString());
      sendSuccess(res, 200, 'Hospital application approved and published.', { application: appDoc });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/hospital-applications/:id/reject',
  requirePermission('hospitals.verify'),
  validate({ body: z.object({ reason: z.string().trim().min(5).max(1000), internalNote: z.string().max(1000).optional() }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findById(req.params.id).select('+internalNotes');
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      const prev = appDoc.status;
      appDoc.status = 'REJECTED';
      appDoc.rejectedAt = new Date();
      appDoc.rejectionReason = req.body.reason;
      appDoc.publicNotes = req.body.reason;
      if (req.body.internalNote) appDoc.internalNotes = req.body.internalNote;
      appDoc.reviewHistory.push({
        action: 'REJECTED',
        actorId: new mongoose.Types.ObjectId(req.user!.id),
        actorRole: 'ADMIN',
        fromStatus: prev,
        toStatus: 'REJECTED',
        note: req.body.reason,
        createdAt: new Date(),
      });
      await appDoc.save();

      await HospitalModel.findByIdAndUpdate(appDoc.hospitalId, {
        $set: { publicationStatus: 'UNPUBLISHED' },
      });

      await audit(req, 'REJECT_HOSPITAL_APPLICATION', 'HospitalApplication', `Rejected ${appDoc.applicationId}: ${req.body.reason}`, appDoc._id.toString());
      sendSuccess(res, 200, 'Hospital application rejected.', { application: appDoc });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/hospital-applications/:id/request-correction',
  requirePermission('hospitals.verify'),
  validate({
    body: z.object({
      note: z.string().trim().min(5).max(1000),
      correctionFields: z.array(z.string().trim()).min(1),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findById(req.params.id);
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      const prev = appDoc.status;
      appDoc.status = 'NEEDS_CORRECTION';
      appDoc.publicNotes = req.body.note;
      appDoc.correctionFields = req.body.correctionFields;
      appDoc.reviewHistory.push({
        action: 'CORRECTION_REQUESTED',
        actorId: new mongoose.Types.ObjectId(req.user!.id),
        actorRole: 'ADMIN',
        fromStatus: prev,
        toStatus: 'NEEDS_CORRECTION',
        note: `${req.body.note} (Fields: ${req.body.correctionFields.join(', ')})`,
        createdAt: new Date(),
      });
      await appDoc.save();

      await audit(req, 'REQUEST_HOSPITAL_CORRECTION', 'HospitalApplication', `Requested corrections on ${appDoc.applicationId}`, appDoc._id.toString());
      sendSuccess(res, 200, 'Corrections requested from hospital.', { application: appDoc });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/hospital-applications/:id/suspend',
  requirePermission('hospitals.verify'),
  validate({ body: z.object({ reason: z.string().trim().min(5).max(1000) }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findById(req.params.id);
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      const prev = appDoc.status;
      appDoc.status = 'SUSPENDED';
      appDoc.publicNotes = req.body.reason;
      appDoc.reviewHistory.push({
        action: 'SUSPENDED',
        actorId: new mongoose.Types.ObjectId(req.user!.id),
        actorRole: 'ADMIN',
        fromStatus: prev,
        toStatus: 'SUSPENDED',
        note: req.body.reason,
        createdAt: new Date(),
      });
      await appDoc.save();

      await HospitalModel.findByIdAndUpdate(appDoc.hospitalId, {
        $set: { publicationStatus: 'UNPUBLISHED' },
      });

      await audit(req, 'SUSPEND_HOSPITAL', 'HospitalApplication', `Suspended ${appDoc.applicationId}: ${req.body.reason}`, appDoc._id.toString());
      sendSuccess(res, 200, 'Hospital suspended and unpublished.', { application: appDoc });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/hospital-applications/:id/documents/:docId/download',
  requirePermission('hospitals.verify'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await HospitalDocumentModel.findOne({
        _id: req.params.docId,
        applicationId: req.params.id,
      }).select('+storageKey');
      if (!doc) throw new AppError(404, 'Document not found.');
      const absPath = path.join(PRIVATE_HOSPITAL_DOC_DIR, doc.storageKey);
      const data = await fs.readFile(absPath);
      res.setHeader('Content-Type', doc.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${doc.originalFileName.replace(/"/g, '')}"`);
      res.send(data);
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 16. ADMIN HOSPITAL LOCATION REVIEW & GEOLOCATION VERIFICATION
// ============================================================================
router.get(
  '/hospitals/location-review',
  requirePermission('hospitals.verify'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const hospitals = await HospitalModel.find({ isActive: true })
        .select('name hospitalType city state locality address pincode location latitude longitude geolocationMetadata provenance')
        .sort({ updatedAt: -1 })
        .lean();

      const items = hospitals.map((h) => {
        const coords = h.location?.coordinates;
        const hasCoords = Array.isArray(coords) && coords.length === 2;
        return {
          id: h._id.toString(),
          name: h.name,
          hospitalType: h.hospitalType,
          city: h.city,
          locality: h.locality,
          address: h.address,
          pincode: h.pincode,
          hasCoords,
          latitude: h.latitude ?? (hasCoords ? coords![1] : null),
          longitude: h.longitude ?? (hasCoords ? coords![0] : null),
          geolocationMetadata: h.geolocationMetadata ?? { source: 'MANUAL', verified: false, pendingReview: false },
          provenanceStatus: h.provenance?.verificationStatus,
        };
      });

      const stats = {
        total: items.length,
        withCoordinates: items.filter((i) => i.hasCoords).length,
        missingCoordinates: items.filter((i) => !i.hasCoords).length,
        verifiedLocations: items.filter((i) => i.geolocationMetadata?.verified).length,
        unverifiedLocations: items.filter((i) => !i.geolocationMetadata?.verified).length,
        syntheticDemoLocations: items.filter((i) => i.geolocationMetadata?.source === 'SYNTHETIC_DEMO').length,
        pendingReview: items.filter((i) => i.geolocationMetadata?.pendingReview).length,
      };

      sendSuccess(res, 200, 'Hospital location review retrieved.', { stats, items });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/hospitals/:id/location/verify',
  requirePermission('hospitals.verify'),
  validate({
    body: z.object({
      latitude: z.number().finite().min(-90).max(90).optional(),
      longitude: z.number().finite().min(-180).max(180).optional(),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hospital = await HospitalModel.findById(req.params.id);
      if (!hospital) throw new AppError(404, 'Hospital not found.');

      if (typeof req.body.latitude === 'number' && typeof req.body.longitude === 'number') {
        hospital.location = { type: 'Point', coordinates: [req.body.longitude, req.body.latitude] };
        hospital.latitude = req.body.latitude;
        hospital.longitude = req.body.longitude;
      }

      if (!hospital.location?.coordinates || hospital.location.coordinates.length !== 2) {
        throw new AppError(400, 'Cannot verify a hospital without valid coordinates.');
      }

      hospital.geolocationMetadata = {
        source: 'ADMIN_VERIFIED',
        verified: true,
        accuracyMeters: null,
        pendingReview: false,
        rejectionReason: null,
        updatedAt: new Date(),
      };
      await hospital.save();

      await audit(req, 'VERIFY_HOSPITAL_LOCATION', 'Hospital', `Verified coordinates for ${hospital.name}`, hospital._id.toString());
      sendSuccess(res, 200, 'Hospital location verified.', { hospital });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/hospitals/:id/location/reject',
  requirePermission('hospitals.verify'),
  validate({ body: z.object({ reason: z.string().trim().min(5).max(500) }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hospital = await HospitalModel.findById(req.params.id);
      if (!hospital) throw new AppError(404, 'Hospital not found.');

      hospital.geolocationMetadata = {
        source: hospital.geolocationMetadata?.source || 'MANUAL',
        verified: false,
        accuracyMeters: null,
        pendingReview: false,
        rejectionReason: req.body.reason,
        updatedAt: new Date(),
      };
      await hospital.save();

      await audit(req, 'REJECT_HOSPITAL_LOCATION', 'Hospital', `Rejected coordinates for ${hospital.name}: ${req.body.reason}`, hospital._id.toString());
      sendSuccess(res, 200, 'Hospital location rejected.', { hospital });
    } catch (err) {
      next(err);
    }
  },
);

export const adminRouter = router;
