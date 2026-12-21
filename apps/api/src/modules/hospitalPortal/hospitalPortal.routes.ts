import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/environment';
import { authenticate } from '../../middleware/authenticate';
import { requireHospitalMembership } from '../../middleware/hospitalAuth';
import { authLimiter, forgotPasswordLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { UserModel } from '../../models/User.model';
import { SessionModel } from '../../models/Session.model';
import { HospitalModel } from '../../models/Hospital.model';
import { DoctorModel } from '../../models/Doctor.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import {
  HospitalApplicationModel,
  HospitalAuditLogModel,
  HospitalDocumentModel,
  HospitalInvitationModel,
  HospitalMembershipModel,
  VerificationTokenModel,
} from '../../models/HospitalPortal.model';
import { hashPassword, verifyPassword } from '../../utils/password';
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokens';
import { sendEmail } from '../../utils/email';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { logger } from '../../utils/logger';
import {
  requestPasswordReset,
  resetPasswordWithToken,
} from '../auth/auth.service';
import type { HospitalMembershipRole } from '@medonly/shared-types';
import mongoose from 'mongoose';

const REFRESH_COOKIE_NAME = 'medonly_refresh';
const PRIVATE_DOC_DIR =
  process.env.VERCEL === '1'
    ? '/tmp/medonly-private-hospital-docs'
    : path.resolve(process.cwd(), './storage/private-hospital-docs');
const MAX_DOC_BYTES = 10 * 1024 * 1024;
const PIN_REGEX = /^[1-9][0-9]{5}$/;

const uploadDoc = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOC_BYTES },
});

function validateFileSignature(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  if (buffer.slice(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

async function generateApplicationId(): Promise<string> {
  const year = new Date().getFullYear();
  for (let i = 0; i < 6; i++) {
    const seq = Math.floor(100000 + crypto.randomInt(0, 900000));
    const candidate = `MED-HOSP-${year}-${seq}`;
    const exists = await HospitalApplicationModel.exists({ applicationId: candidate });
    if (!exists) return candidate;
  }
  return `MED-HOSP-${year}-${Date.now().toString().slice(-6)}`;
}

async function logHospitalAudit(
  hospitalId: string | mongoose.Types.ObjectId,
  action: string,
  summary: string,
  actorId?: string | null,
  applicationId?: string | mongoose.Types.ObjectId | null,
  metadata?: Record<string, unknown>,
) {
  await HospitalAuditLogModel.create({
    hospitalId,
    applicationId: applicationId || null,
    actorId: actorId || null,
    action,
    summary,
    metadata,
  });
}

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: `${env.API_PREFIX}`,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: `${env.API_PREFIX}`,
  });
}

function resolveHospitalRedirect(status: string | undefined): string {
  switch (status) {
    case 'APPROVED':
      return '/hospital/dashboard';
    case 'DRAFT':
      return '/hospital/register';
    case 'NEEDS_CORRECTION':
      return '/hospital/status';
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
    case 'EMAIL_VERIFICATION_PENDING':
    case 'MOBILE_VERIFICATION_PENDING':
    case 'REJECTED':
    case 'SUSPENDED':
      return '/hospital/status';
    default:
      return '/hospital/status';
  }
}

const registerHospitalSchema = z.object({
  // Step 1: Basic Info
  hospitalName: z.string().trim().min(3).max(160),
  hospitalType: z
    .enum(['GOVERNMENT', 'PRIVATE', 'TRUST_CHARITABLE', 'CLINIC', 'DIAGNOSTIC_CENTER'])
    .default('PRIVATE'),
  ownershipType: z
    .enum(['GOVERNMENT', 'PRIVATE', 'TRUST_NON_PROFIT', 'OTHER'])
    .default('PRIVATE'),
  facilityCategory: z.string().trim().max(100).optional(),
  yearEstablished: z.coerce.number().int().min(1800).max(2100).optional().nullable(),
  website: z.string().trim().url().optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional(),
  bedCount: z.coerce.number().int().min(0).max(10000).optional().nullable(),
  branchCount: z.coerce.number().int().min(1).max(500).optional().nullable(),

  // Step 2: Location (Default: Bhopal, MP, India)
  country: z.string().trim().default('India'),
  state: z.string().trim().min(2).default('Madhya Pradesh'),
  district: z.string().trim().min(2).default('Bhopal'),
  city: z.string().trim().min(2).default('Bhopal'),
  locality: z.string().trim().min(2).max(120),
  pincode: z.string().trim().regex(PIN_REGEX, 'Enter a valid 6-digit Indian PIN code.'),
  address: z.string().trim().min(5).max(300),
  landmark: z.string().trim().max(160).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),

  // Step 3: Authorized Representative
  representativeName: z.string().trim().min(2).max(120),
  designation: z.string().trim().min(2).max(120),
  officialEmail: z.string().trim().toLowerCase().email(),
  mobileNumber: z.string().trim().min(10).max(15),
  alternateContact: z.string().trim().max(20).optional(),
  authorityConfirmed: z.boolean().refine((v) => v === true, {
    message: 'You must confirm authority to represent the hospital.',
  }),

  // Step 5: Specialties & Facilities
  specialties: z.array(z.string().trim()).default([]),
  facilities: z.array(z.string().trim()).default([]),
  emergencyAvailable: z.boolean().default(false),

  // Step 6: Account Creation
  loginEmail: z.string().trim().toLowerCase().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[0-9]/, 'Include at least one number.'),
  termsAccepted: z.boolean().refine((v) => v === true, {
    message: 'Accept Terms & Conditions to register.',
  }),
  privacyAccepted: z.boolean().refine((v) => v === true, {
    message: 'Accept Privacy Policy to register.',
  }),
});

// ============================================================================
// PART A: HOSPITAL REGISTRATION & VERIFICATION (Mounted at /api/v1/hospitals)
// ============================================================================
export const hospitalRegistrationRouter = Router();

hospitalRegistrationRouter.post(
  '/register',
  authLimiter,
  validate({ body: registerHospitalSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body;
      const existingUser = await UserModel.findOne({ email: b.loginEmail }).lean();
      if (existingUser) {
        throw new AppError(409, 'An account with this login email already exists.');
      }

      const passwordHash = await hashPassword(b.password);
      const user = await UserModel.create({
        fullName: b.representativeName,
        email: b.loginEmail,
        phone: b.mobileNumber,
        passwordHash,
        role: 'HOSPITAL_ADMIN',
        city: b.city,
        state: b.state,
        pincode: b.pincode,
        isEmailVerified: false,
        isPhoneVerified: false,
        isActive: true,
      });

      const hasCoords =
        typeof b.latitude === 'number' &&
        typeof b.longitude === 'number' &&
        Number.isFinite(b.latitude) &&
        Number.isFinite(b.longitude);

      const nowIso = new Date().toISOString();
      const hospital = await HospitalModel.create({
        name: b.hospitalName,
        hospitalType: b.hospitalType,
        ownershipType: b.ownershipType,
        facilityCategory: b.facilityCategory,
        yearEstablished: b.yearEstablished ?? null,
        description: b.description,
        bedCount: b.bedCount ?? null,
        branchCount: b.branchCount ?? 1,
        country: b.country,
        state: b.state,
        district: b.district,
        city: b.city,
        locality: b.locality,
        pincode: b.pincode,
        address: b.address,
        landmark: b.landmark,
        ...(hasCoords ? { location: { type: 'Point', coordinates: [b.longitude, b.latitude] } } : {}),
        specialties: b.specialties,
        facilities: b.facilities,
        emergencyAvailable: b.emergencyAvailable,
        phone: b.mobileNumber,
        website: b.website || undefined,
        publicationStatus: 'DRAFT', // NEVER visible in patient directory until Admin approves!
        provenance: {
          sourceName: 'Hospital Self-Registration',
          sourceType: 'HOSPITAL_SUBMISSION',
          verificationStatus: 'UNVERIFIED',
          lastVerifiedAt: null,
          lastUpdatedAt: nowIso,
        },
        isActive: true,
      });

      const applicationId = await generateApplicationId();
      const appDoc = await HospitalApplicationModel.create({
        applicationId,
        hospitalId: hospital._id,
        submittedByUserId: user._id,
        status: 'DRAFT',
        currentStep: 4,
        representative: {
          fullName: b.representativeName,
          designation: b.designation,
          officialEmail: b.officialEmail,
          mobileNumber: b.mobileNumber,
          alternateContact: b.alternateContact,
          authorityConfirmed: b.authorityConfirmed,
        },
        termsAcceptedAt: new Date(),
        privacyAcceptedAt: new Date(),
        authorizationDeclaredAt: new Date(),
        reviewHistory: [
          {
            action: 'REGISTRATION_STARTED',
            actorId: user._id,
            actorRole: 'HOSPITAL_ADMIN',
            toStatus: 'DRAFT',
            note: 'Hospital onboarding application created.',
            createdAt: new Date(),
          },
        ],
      });

      await HospitalMembershipModel.create({
        userId: user._id,
        hospitalId: hospital._id,
        role: 'HOSPITAL_ADMIN',
        permissions: ['*'],
        status: 'ACTIVE',
        joinedAt: new Date(),
      });

      // Create Email verification token & Mobile OTP (hashed!)
      const rawEmailToken = generateOpaqueToken(24);
      const rawOtp = String(crypto.randomInt(100000, 999999));

      await VerificationTokenModel.create([
        {
          userId: user._id,
          applicationId: appDoc._id,
          channel: 'EMAIL',
          target: b.loginEmail,
          tokenHash: hashToken(rawEmailToken),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          lastSentAt: new Date(),
        },
        {
          userId: user._id,
          applicationId: appDoc._id,
          channel: 'MOBILE',
          target: b.mobileNumber,
          tokenHash: hashToken(rawOtp),
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
          maxAttempts: 5,
          lastSentAt: new Date(),
        },
      ]);

      const verifyUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/hospital/verify?token=${encodeURIComponent(rawEmailToken)}`;
      const emailResult = await sendEmail({
        to: b.loginEmail,
        subject: `MedOnly — Verify Your Hospital Account (${applicationId})`,
        text: `Thank you for registering ${b.hospitalName}.\nApplication ID: ${applicationId}\nVerify email: ${verifyUrl}`,
      });

      if (!emailResult.sent && env.isDev) {
        logger.info('Hospital verification prepared (SMTP/SMS not configured in dev)', {
          applicationId,
          emailConfigured: emailResult.sent,
        });
      }

      const sessionId = new mongoose.Types.ObjectId().toString();
      const { token: refreshToken, expiresAt } = signRefreshToken(user._id.toString(), sessionId);
      await SessionModel.create({
        _id: sessionId,
        userId: user._id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
        deviceInfo: req.headers['user-agent']?.slice(0, 200),
      });
      const accessToken = signAccessToken(user._id.toString(), 'HOSPITAL_ADMIN');
      setRefreshCookie(res, refreshToken, expiresAt);

      await logHospitalAudit(
        hospital._id,
        'HOSPITAL_REGISTERED',
        `Hospital application ${applicationId} registered by ${b.loginEmail}`,
        user._id.toString(),
        appDoc._id,
      );

      sendSuccess(res, 201, 'Hospital registration initiated. Verification required before approval.', {
        applicationId: appDoc.applicationId,
        applicationMongoId: appDoc._id.toString(),
        hospitalId: hospital._id.toString(),
        status: appDoc.status,
        emailVerificationDelivered: emailResult.sent,
        smsVerificationDelivered: false,
        providerNotice: !emailResult.sent
          ? 'Email/SMS providers are not configured in this environment. Verification status remains pending.'
          : undefined,
        user: user.toPublicUser(),
        accessToken,
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalRegistrationRouter.patch(
  '/registration/:id',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findOne({
        $or: [
          ...(mongoose.isValidObjectId(req.params.id) ? [{ _id: req.params.id }] : []),
          { applicationId: req.params.id },
        ],
        hospitalId: req.hospitalContext!.hospitalId,
      });
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      if (!['DRAFT', 'NEEDS_CORRECTION', 'EMAIL_VERIFICATION_PENDING', 'MOBILE_VERIFICATION_PENDING'].includes(appDoc.status)) {
        throw new AppError(400, `Application in status ${appDoc.status} cannot be edited directly.`);
      }

      const hospital = await HospitalModel.findById(appDoc.hospitalId);
      if (hospital) {
        const editable = [
          'name', 'hospitalType', 'ownershipType', 'facilityCategory', 'yearEstablished',
          'description', 'bedCount', 'branchCount', 'address', 'locality', 'landmark',
          'district', 'city', 'state', 'country', 'pincode', 'specialties', 'facilities',
          'emergencyAvailable', 'website',
        ];
        for (const key of editable) {
          if (req.body[key] !== undefined) {
            (hospital as unknown as Record<string, unknown>)[key] = req.body[key];
          }
        }
        await hospital.save();
      }

      if (typeof req.body.currentStep === 'number') {
        appDoc.currentStep = Math.min(Math.max(req.body.currentStep, 1), 7);
      }
      if (req.body.draftData && typeof req.body.draftData === 'object') {
        appDoc.draftData = { ...appDoc.draftData, ...req.body.draftData };
      }
      await appDoc.save();

      await logHospitalAudit(
        appDoc.hospitalId,
        'APPLICATION_UPDATED',
        `Updated draft/corrections on ${appDoc.applicationId}`,
        req.user!.id,
        appDoc._id,
      );
      sendSuccess(res, 200, 'Registration progress saved.', { application: appDoc, hospital });
    } catch (err) {
      next(err);
    }
  },
);

hospitalRegistrationRouter.post(
  '/registration/:id/documents',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER']),
  uploadDoc.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findOne({
        $or: [
          ...(mongoose.isValidObjectId(req.params.id) ? [{ _id: req.params.id }] : []),
          { applicationId: req.params.id },
        ],
        hospitalId: req.hospitalContext!.hospitalId,
      });
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      if (!req.file) throw new AppError(400, 'Document file is required.');
      const sig = validateFileSignature(req.file.buffer);
      if (!sig) {
        throw new AppError(400, 'Unsupported file type. Upload PDF, JPG, PNG, or WEBP.');
      }

      await fs.mkdir(PRIVATE_DOC_DIR, { recursive: true });
      const storageKey = `${appDoc.hospitalId.toString()}/${crypto.randomUUID()}.${sig.ext}`;
      const absPath = path.join(PRIVATE_DOC_DIR, storageKey);
      await fs.mkdir(path.dirname(absPath), { recursive: true });
      await fs.writeFile(absPath, req.file.buffer);

      const doc = await HospitalDocumentModel.create({
        applicationId: appDoc._id,
        hospitalId: appDoc.hospitalId,
        documentType: String(req.body.documentType || 'SUPPORTING_DOCUMENT').trim(),
        documentNumber: req.body.documentNumber ? String(req.body.documentNumber).trim() : undefined,
        issuingAuthority: req.body.issuingAuthority ? String(req.body.issuingAuthority).trim() : undefined,
        issueDate: req.body.issueDate ? String(req.body.issueDate).trim() : undefined,
        expiryDate: req.body.expiryDate ? String(req.body.expiryDate).trim() : undefined,
        originalFileName: path.basename(req.file.originalname).slice(0, 140),
        storageKey,
        mimeType: sig.mime,
        fileSize: req.file.size,
        reviewStatus: 'PENDING',
        uploadedBy: req.user!.id,
      });

      await logHospitalAudit(
        appDoc.hospitalId,
        'DOCUMENT_UPLOADED',
        `Uploaded ${doc.documentType} (${doc.originalFileName})`,
        req.user!.id,
        appDoc._id,
      );

      sendSuccess(res, 201, 'Document uploaded privately. Verification pending admin review.', {
        document: {
          id: doc._id.toString(),
          documentType: doc.documentType,
          documentNumber: doc.documentNumber,
          originalFileName: doc.originalFileName,
          mimeType: doc.mimeType,
          fileSize: doc.fileSize,
          reviewStatus: doc.reviewStatus,
          createdAt: doc.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalRegistrationRouter.post(
  '/registration/:id/submit',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findOne({
        $or: [
          ...(mongoose.isValidObjectId(req.params.id) ? [{ _id: req.params.id }] : []),
          { applicationId: req.params.id },
        ],
        hospitalId: req.hospitalContext!.hospitalId,
      });
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      if (!['DRAFT', 'NEEDS_CORRECTION', 'EMAIL_VERIFICATION_PENDING', 'MOBILE_VERIFICATION_PENDING'].includes(appDoc.status)) {
        throw new AppError(400, `Application already in status ${appDoc.status}.`);
      }

      const prev = appDoc.status;
      appDoc.status = 'SUBMITTED';
      appDoc.submittedAt = new Date();
      appDoc.correctionFields = [];
      appDoc.currentStep = 7;
      appDoc.reviewHistory.push({
        action: prev === 'NEEDS_CORRECTION' ? 'RESUBMITTED' : 'SUBMITTED',
        actorId: new mongoose.Types.ObjectId(req.user!.id),
        actorRole: 'HOSPITAL_ADMIN',
        fromStatus: prev,
        toStatus: 'SUBMITTED',
        note: 'Submitted for administrator verification review.',
        createdAt: new Date(),
      });
      await appDoc.save();

      await logHospitalAudit(
        appDoc.hospitalId,
        'APPLICATION_SUBMITTED',
        `Application ${appDoc.applicationId} submitted for admin review`,
        req.user!.id,
        appDoc._id,
      );

      sendSuccess(res, 200, 'Application submitted for review. It will remain unpublished until approved.', {
        applicationId: appDoc.applicationId,
        status: appDoc.status,
        submittedAt: appDoc.submittedAt,
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalRegistrationRouter.get(
  '/registration/:id/status',
  authenticate,
  requireHospitalMembership(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appDoc = await HospitalApplicationModel.findOne({
        $or: [
          ...(mongoose.isValidObjectId(req.params.id) ? [{ _id: req.params.id }] : []),
          { applicationId: req.params.id },
        ],
        hospitalId: req.hospitalContext!.hospitalId,
      }).lean(); // internalNotes excluded by select:false!
      if (!appDoc) throw new AppError(404, 'Hospital application not found.');

      const docs = await HospitalDocumentModel.find({ applicationId: appDoc._id })
        .select('documentType documentNumber originalFileName mimeType fileSize reviewStatus reviewNote createdAt')
        .lean();

      const hospital = await HospitalModel.findById(appDoc.hospitalId)
        .select('name hospitalType city state locality pincode address publicationStatus provenance')
        .lean();

      sendSuccess(res, 200, 'Application status retrieved.', {
        application: { ...appDoc, id: appDoc._id.toString() },
        hospital,
        documents: docs.map((d) => ({ ...d, id: d._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalRegistrationRouter.post(
  '/verify-email',
  authLimiter,
  validate({ body: z.object({ token: z.string().min(10) }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tokenHash = hashToken(req.body.token);
      const record = await VerificationTokenModel.findOne({ channel: 'EMAIL', tokenHash });
      if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
        throw new AppError(400, 'Verification token is invalid or expired.');
      }
      record.usedAt = new Date();
      await record.save();

      await UserModel.findByIdAndUpdate(record.userId, { $set: { isEmailVerified: true } });
      if (record.applicationId) {
        await HospitalApplicationModel.findByIdAndUpdate(record.applicationId, {
          $set: { emailVerified: true },
        });
      }
      sendSuccess(res, 200, 'Email verified successfully.');
    } catch (err) {
      next(err);
    }
  },
);

hospitalRegistrationRouter.post(
  '/verify-mobile',
  authLimiter,
  authenticate,
  validate({ body: z.object({ otp: z.string().regex(/^\d{6}$/, 'Enter a 6-digit OTP.') }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await VerificationTokenModel.findOne({
        userId: req.user!.id,
        channel: 'MOBILE',
        usedAt: null,
      }).sort({ createdAt: -1 });

      if (!record || record.expiresAt.getTime() < Date.now()) {
        throw new AppError(400, 'OTP is expired or missing. Request a new OTP.');
      }
      if (record.attempts >= record.maxAttempts) {
        throw new AppError(429, 'Maximum OTP verification attempts exceeded. Request a new OTP.');
      }

      if (record.tokenHash !== hashToken(req.body.otp)) {
        record.attempts += 1;
        await record.save();
        throw new AppError(400, 'Incorrect OTP. Please try again.');
      }

      record.usedAt = new Date();
      await record.save();

      await UserModel.findByIdAndUpdate(req.user!.id, { $set: { isPhoneVerified: true } });
      if (record.applicationId) {
        await HospitalApplicationModel.findByIdAndUpdate(record.applicationId, {
          $set: { mobileVerified: true },
        });
      }
      sendSuccess(res, 200, 'Mobile number verified successfully.');
    } catch (err) {
      next(err);
    }
  },
);

hospitalRegistrationRouter.post(
  '/resend-verification',
  authLimiter,
  authenticate,
  validate({ body: z.object({ channel: z.enum(['EMAIL', 'MOBILE']) }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const last = await VerificationTokenModel.findOne({
        userId: req.user!.id,
        channel: req.body.channel,
      }).sort({ lastSentAt: -1 });

      if (last && Date.now() - last.lastSentAt.getTime() < 30_000) {
        throw new AppError(429, 'Please wait 30 seconds before requesting another code.');
      }

      const user = await UserModel.findById(req.user!.id).select('email phone').lean();
      if (!user) throw new AppError(404, 'Account not found.');

      const membership = await HospitalMembershipModel.findOne({ userId: req.user!.id }).lean();
      const appDoc = membership
        ? await HospitalApplicationModel.findOne({ hospitalId: membership.hospitalId }).sort({ createdAt: -1 }).lean()
        : null;

      if (req.body.channel === 'EMAIL') {
        const raw = generateOpaqueToken(24);
        await VerificationTokenModel.create({
          userId: user._id,
          applicationId: appDoc?._id ?? null,
          channel: 'EMAIL',
          target: user.email,
          tokenHash: hashToken(raw),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          lastSentAt: new Date(),
        });
        const emailResult = await sendEmail({
          to: user.email,
          subject: 'MedOnly — Hospital Email Verification',
          text: `Verify your hospital account: ${env.FRONTEND_URL}/hospital/verify?token=${encodeURIComponent(raw)}`,
        });
        sendSuccess(
          res,
          200,
          emailResult.sent
            ? 'Verification email sent.'
            : 'Email provider not configured in this environment. Verification remains pending.',
          { delivered: emailResult.sent },
        );
        return;
      }

      const rawOtp = String(crypto.randomInt(100000, 999999));
      await VerificationTokenModel.create({
        userId: user._id,
        applicationId: appDoc?._id ?? null,
        channel: 'MOBILE',
        target: user.phone || 'unset',
        tokenHash: hashToken(rawOtp),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        maxAttempts: 5,
        lastSentAt: new Date(),
      });
      sendSuccess(
        res,
        200,
        'SMS provider is not configured in this environment. OTP recorded securely without external SMS delivery.',
        { delivered: false },
      );
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// PART B: HOSPITAL PORTAL AUTH, PROFILE, DASHBOARD & STAFF (/api/v1/hospital)
// ============================================================================
export const hospitalPortalRouter = Router();

hospitalPortalRouter.post(
  '/auth/login',
  authLimiter,
  validate({
    body: z.object({
      email: z.string().trim().toLowerCase().email(),
      password: z.string().min(1),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await UserModel.findOne({ email: req.body.email }).select(
        '+passwordHash +failedLoginAttempts +lockUntil',
      );
      if (!user) throw new AppError(401, 'Invalid email or password.');

      if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
        throw new AppError(423, 'Account temporarily locked due to repeated failed attempts. Try again later.');
      }

      const valid = await verifyPassword(req.body.password, user.passwordHash);
      if (!valid) {
        user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
        if (user.failedLoginAttempts >= 5) {
          user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        }
        await user.save();
        throw new AppError(401, 'Invalid email or password.');
      }

      if (!['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'].includes(user.role)) {
        throw new AppError(403, 'This account is not authorized for the Hospital Portal.');
      }
      if (!user.isActive) {
        throw new AppError(403, 'This account has been suspended. Please contact MedOnly support.');
      }

      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();

      const membership = await HospitalMembershipModel.findOne({
        userId: user._id,
        status: 'ACTIVE',
      }).lean();
      if (!membership) {
        throw new AppError(403, 'No active hospital membership linked to this account.');
      }

      const appDoc = await HospitalApplicationModel.findOne({
        hospitalId: membership.hospitalId,
      })
        .sort({ createdAt: -1 })
        .lean();

      const hospital = await HospitalModel.findById(membership.hospitalId)
        .select('name city state locality publicationStatus provenance')
        .lean();

      const sessionId = new mongoose.Types.ObjectId().toString();
      const { token: refreshToken, expiresAt } = signRefreshToken(user._id.toString(), sessionId);
      await SessionModel.create({
        _id: sessionId,
        userId: user._id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
        deviceInfo: req.headers['user-agent']?.slice(0, 200),
      });
      const accessToken = signAccessToken(user._id.toString(), user.role);
      setRefreshCookie(res, refreshToken, expiresAt);

      sendSuccess(res, 200, 'Signed in to Hospital Portal.', {
        user: user.toPublicUser(),
        accessToken,
        membership: {
          hospitalId: membership.hospitalId.toString(),
          role: membership.role,
          status: membership.status,
        },
        application: appDoc
          ? {
              id: appDoc._id.toString(),
              applicationId: appDoc.applicationId,
              status: appDoc.status,
              emailVerified: appDoc.emailVerified,
              mobileVerified: appDoc.mobileVerified,
            }
          : null,
        hospital,
        redirectTo: resolveHospitalRedirect(appDoc?.status),
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.post('/auth/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const raw = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (typeof raw === 'string' && raw) {
      await SessionModel.findOneAndUpdate(
        { tokenHash: hashToken(raw), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }
    clearRefreshCookie(res);
    sendSuccess(res, 200, 'Signed out from Hospital Portal.');
  } catch (err) {
    next(err);
  }
});

hospitalPortalRouter.post('/auth/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const raw = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (!raw || typeof raw !== 'string') throw new AppError(401, 'Refresh token required.');

    let payload;
    try {
      payload = verifyRefreshToken(raw);
    } catch {
      throw new AppError(401, 'Invalid or expired refresh token.');
    }

    const session = await SessionModel.findOne({ _id: payload.sid, tokenHash: hashToken(raw) });
    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw new AppError(401, 'Session is invalid, expired, or revoked.');
    }
    const user = await UserModel.findById(session.userId);
    if (!user || !user.isActive || !['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'].includes(user.role)) {
      throw new AppError(401, 'Account unavailable.');
    }
    session.revokedAt = new Date();
    await session.save();

    const newSid = new mongoose.Types.ObjectId().toString();
    const { token: newRefresh, expiresAt } = signRefreshToken(user._id.toString(), newSid);
    await SessionModel.create({
      _id: newSid,
      userId: user._id,
      tokenHash: hashToken(newRefresh),
      expiresAt,
    });
    const accessToken = signAccessToken(user._id.toString(), user.role);
    setRefreshCookie(res, newRefresh, expiresAt);
    sendSuccess(res, 200, 'Session refreshed.', { accessToken, user: user.toPublicUser() });
  } catch (err) {
    next(err);
  }
});

hospitalPortalRouter.get(
  '/auth/me',
  authenticate,
  requireHospitalMembership(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await UserModel.findById(req.user!.id);
      const hospital = await HospitalModel.findById(req.hospitalContext!.hospitalId).lean();
      const appDoc = await HospitalApplicationModel.findOne({
        hospitalId: req.hospitalContext!.hospitalId,
      })
        .sort({ createdAt: -1 })
        .lean();

      sendSuccess(res, 200, 'Hospital session retrieved.', {
        user: user?.toPublicUser(),
        membership: req.hospitalContext,
        hospital,
        application: appDoc ? { ...appDoc, id: appDoc._id.toString() } : null,
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.post(
  '/auth/forgot-password',
  forgotPasswordLimiter,
  validate({ body: z.object({ email: z.string().trim().toLowerCase().email() }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await requestPasswordReset(req.body.email);
      sendSuccess(res, 200, result.message, { emailDelivered: result.emailDelivered });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.post(
  '/auth/reset-password',
  authLimiter,
  validate({
    body: z.object({
      token: z.string().min(10),
      newPassword: z
        .string()
        .min(8)
        .regex(/[A-Z]/, 'Include an uppercase letter.')
        .regex(/[0-9]/, 'Include a number.'),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await resetPasswordWithToken(req.body.token, req.body.newPassword);
      clearRefreshCookie(res);
      sendSuccess(res, 200, 'Password reset successfully.');
    } catch (err) {
      next(err);
    }
  },
);

// Dashboard (strict org isolation, live DB metrics)
hospitalPortalRouter.get(
  '/dashboard',
  authenticate,
  requireHospitalMembership(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hid = req.hospitalContext!.hospitalId;
      const [hospital, appDoc, publishedDoctors, pendingDoctors, publishedPrices, pendingPrices, staffCount, recentActivity] =
        await Promise.all([
          HospitalModel.findById(hid).lean(),
          HospitalApplicationModel.findOne({ hospitalId: hid }).sort({ createdAt: -1 }).lean(),
          DoctorModel.countDocuments({
            hospitalIds: hid,
            isActive: true,
            'provenance.verificationStatus': { $in: ['VERIFIED', 'HOSPITAL_PUBLISHED'] },
          }),
          DoctorModel.countDocuments({
            hospitalIds: hid,
            isActive: true,
            'provenance.verificationStatus': 'UNVERIFIED',
          }),
          TreatmentCostRecordModel.countDocuments({
            hospitalId: hid,
            isActive: true,
            'provenance.verificationStatus': { $in: ['VERIFIED', 'HOSPITAL_PUBLISHED'] },
          }),
          TreatmentCostRecordModel.countDocuments({
            hospitalId: hid,
            isActive: true,
            'provenance.verificationStatus': 'UNVERIFIED',
          }),
          HospitalMembershipModel.countDocuments({ hospitalId: hid, status: 'ACTIVE' }),
          HospitalAuditLogModel.find({ hospitalId: hid }).sort({ createdAt: -1 }).limit(10).lean(),
        ]);

      const fields = [
        hospital?.name,
        hospital?.address,
        hospital?.locality,
        hospital?.pincode,
        hospital?.description,
        hospital?.phone,
        hospital?.specialties?.length ? 'ok' : '',
        hospital?.facilities?.length ? 'ok' : '',
      ];
      const completion = Math.round((fields.filter(Boolean).length / fields.length) * 100);

      sendSuccess(res, 200, 'Hospital dashboard loaded.', {
        hospital,
        membershipRole: req.hospitalContext!.membershipRole,
        applicationStatus: appDoc?.status || 'DRAFT',
        applicationId: appDoc?.applicationId || null,
        metrics: {
          profileCompletion: completion,
          profileViews: hospital?.profileViews ?? 0,
          publishedDoctors,
          pendingDoctors,
          publishedPrices,
          pendingPrices,
          staffCount,
        },
        recentActivity,
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.get(
  '/profile',
  authenticate,
  requireHospitalMembership(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hospital = await HospitalModel.findById(req.hospitalContext!.hospitalId).lean();
      if (!hospital) throw new AppError(404, 'Hospital not found.');
      sendSuccess(res, 200, 'Hospital profile retrieved.', { hospital });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.patch(
  '/profile',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER', 'HOSPITAL_DATA_MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hospital = await HospitalModel.findById(req.hospitalContext!.hospitalId);
      if (!hospital) throw new AppError(404, 'Hospital not found.');

      const allowed = [
        'description', 'phone', 'website', 'bedCount', 'branchCount',
        'specialties', 'facilities', 'emergencyAvailable', 'landmark',
      ];
      for (const k of allowed) {
        if (req.body[k] !== undefined) {
          (hospital as unknown as Record<string, unknown>)[k] = req.body[k];
        }
      }
      hospital.provenance = { ...hospital.provenance, lastUpdatedAt: new Date().toISOString() };
      await hospital.save();

      await logHospitalAudit(
        hospital._id,
        'PROFILE_UPDATED',
        'Updated hospital profile details',
        req.user!.id,
      );
      sendSuccess(res, 200, 'Hospital profile updated.', { hospital });
    } catch (err) {
      next(err);
    }
  },
);

// Staff & Team Management (Strict Org Isolation)
hospitalPortalRouter.get(
  '/staff',
  authenticate,
  requireHospitalMembership(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hid = req.hospitalContext!.hospitalId;
      const [members, invitations] = await Promise.all([
        HospitalMembershipModel.find({ hospitalId: hid })
          .populate('userId', 'fullName email phone isActive')
          .sort({ createdAt: -1 })
          .lean(),
        HospitalInvitationModel.find({ hospitalId: hid, status: 'PENDING' })
          .sort({ createdAt: -1 })
          .lean(),
      ]);
      sendSuccess(res, 200, 'Hospital staff retrieved.', {
        members: members.map((m) => ({
          id: m._id.toString(),
          role: m.role,
          status: m.status,
          joinedAt: m.joinedAt,
          user: m.userId,
        })),
        invitations: invitations.map((i) => ({
          id: i._id.toString(),
          email: i.email,
          role: i.role,
          status: i.status,
          expiresAt: i.expiresAt,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.post(
  '/staff/invite',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN']),
  validate({
    body: z.object({
      email: z.string().trim().toLowerCase().email(),
      role: z.enum(['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER', 'HOSPITAL_DATA_MANAGER', 'HOSPITAL_VIEWER']),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hid = req.hospitalContext!.hospitalId;
      const rawToken = generateOpaqueToken(24);
      const invite = await HospitalInvitationModel.create({
        hospitalId: hid,
        email: req.body.email,
        role: req.body.role as HospitalMembershipRole,
        tokenHash: hashToken(rawToken),
        invitedBy: req.user!.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      const inviteUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/hospital/invite/accept?token=${encodeURIComponent(rawToken)}`;
      const emailResult = await sendEmail({
        to: req.body.email,
        subject: 'MedOnly — Hospital Staff Invitation',
        text: `You have been invited as ${req.body.role} to manage a hospital on MedOnly.\nAccept invitation: ${inviteUrl}`,
      });

      await logHospitalAudit(
        hid,
        'STAFF_INVITED',
        `Invited ${req.body.email} as ${req.body.role}`,
        req.user!.id,
      );

      sendSuccess(res, 201, emailResult.sent ? 'Staff invitation sent.' : 'Invitation created (SMTP not configured; share securely).', {
        invitation: {
          id: invite._id.toString(),
          email: invite.email,
          role: invite.role,
          expiresAt: invite.expiresAt,
        },
        emailDelivered: emailResult.sent,
      });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.post(
  '/staff/accept-invitation',
  authLimiter,
  validate({
    body: z.object({
      token: z.string().min(10),
      fullName: z.string().trim().min(2).max(120),
      password: z
        .string()
        .min(8)
        .regex(/[A-Z]/, 'Include an uppercase letter.')
        .regex(/[0-9]/, 'Include a number.'),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invite = await HospitalInvitationModel.findOne({
        tokenHash: hashToken(req.body.token),
        status: 'PENDING',
      });
      if (!invite || invite.expiresAt.getTime() < Date.now()) {
        throw new AppError(400, 'Invitation link is invalid or expired.');
      }

      let user = await UserModel.findOne({ email: invite.email });
      if (!user) {
        const passwordHash = await hashPassword(req.body.password);
        user = await UserModel.create({
          fullName: req.body.fullName,
          email: invite.email,
          passwordHash,
          role: invite.role === 'HOSPITAL_ADMIN' ? 'HOSPITAL_ADMIN' : 'HOSPITAL_STAFF',
          isEmailVerified: true,
          isActive: true,
        });
      }

      await HospitalMembershipModel.findOneAndUpdate(
        { userId: user._id, hospitalId: invite.hospitalId },
        {
          $set: {
            role: invite.role,
            status: 'ACTIVE',
            invitedBy: invite.invitedBy,
            joinedAt: new Date(),
          },
        },
        { upsert: true, new: true },
      );

      invite.status = 'ACCEPTED';
      invite.acceptedAt = new Date();
      await invite.save();

      await logHospitalAudit(
        invite.hospitalId,
        'STAFF_JOINED',
        `${invite.email} accepted invitation as ${invite.role}`,
        user._id.toString(),
      );
      sendSuccess(res, 200, 'Invitation accepted. You can now sign in to the Hospital Portal.');
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.patch(
  '/staff/:id',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN']),
  validate({
    body: z.object({
      role: z.enum(['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER', 'HOSPITAL_DATA_MANAGER', 'HOSPITAL_VIEWER']),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hid = req.hospitalContext!.hospitalId;
      const member = await HospitalMembershipModel.findOne({ _id: req.params.id, hospitalId: hid });
      if (!member) throw new AppError(404, 'Staff member not found in your hospital.');
      member.role = req.body.role as HospitalMembershipRole;
      await member.save();
      await logHospitalAudit(hid, 'STAFF_ROLE_UPDATED', `Updated staff role to ${req.body.role}`, req.user!.id);
      sendSuccess(res, 200, 'Staff role updated.', { member });
    } catch (err) {
      next(err);
    }
  },
);

hospitalPortalRouter.post(
  '/staff/:id/deactivate',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hid = req.hospitalContext!.hospitalId;
      const member = await HospitalMembershipModel.findOne({ _id: req.params.id, hospitalId: hid });
      if (!member) throw new AppError(404, 'Staff member not found in your hospital.');
      if (member.userId.toString() === req.user!.id) {
        throw new AppError(400, 'You cannot deactivate your own active admin membership.');
      }
      member.status = 'SUSPENDED';
      await member.save();
      await SessionModel.updateMany(
        { userId: member.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      await logHospitalAudit(hid, 'STAFF_DEACTIVATED', 'Deactivated staff membership and revoked sessions', req.user!.id);
      sendSuccess(res, 200, 'Staff member deactivated and active sessions revoked.');
    } catch (err) {
      next(err);
    }
  },
);

// Hospital Location Update (Organization-Isolated — never auto-verifies!)
hospitalPortalRouter.patch(
  '/location',
  authenticate,
  requireHospitalMembership(['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER']),
  validate({
    body: z.object({
      latitude: z.number().finite().min(-90).max(90),
      longitude: z.number().finite().min(-180).max(180),
      address: z.string().trim().min(5).max(300).optional(),
      locality: z.string().trim().min(2).max(120).optional(),
      landmark: z.string().trim().max(160).optional(),
      pincode: z.string().trim().regex(PIN_REGEX).optional(),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hid = req.hospitalContext!.hospitalId;
      const hospital = await HospitalModel.findById(hid);
      if (!hospital) throw new AppError(404, 'Hospital not found.');

      const { latitude, longitude, address, locality, landmark, pincode } = req.body;
      hospital.location = { type: 'Point', coordinates: [longitude, latitude] };
      hospital.latitude = latitude;
      hospital.longitude = longitude;
      if (address) hospital.address = address;
      if (locality) hospital.locality = locality;
      if (landmark !== undefined) hospital.landmark = landmark;
      if (pincode) hospital.pincode = pincode;

      // Never auto-verify hospital-submitted coordinates!
      hospital.geolocationMetadata = {
        source: 'MANUAL',
        verified: false,
        accuracyMeters: null,
        pendingReview: true,
        rejectionReason: null,
        updatedAt: new Date(),
      };
      await hospital.save();

      await logHospitalAudit(
        hospital._id,
        'LOCATION_UPDATED',
        `Submitted new coordinates [${longitude.toFixed(5)}, ${latitude.toFixed(5)}] for admin review`,
        req.user!.id,
      );

      sendSuccess(res, 200, 'Location updated and submitted for admin verification.', {
        location: hospital.location,
        latitude: hospital.latitude,
        longitude: hospital.longitude,
        geolocationMetadata: hospital.geolocationMetadata,
      });
    } catch (err) {
      next(err);
    }
  },
);

// Hospital-scoped Private Document Download (Organization-Isolated)
hospitalPortalRouter.get(
  '/documents/:docId/download',
  authenticate,
  requireHospitalMembership(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await HospitalDocumentModel.findOne({
        _id: req.params.docId,
        hospitalId: req.hospitalContext!.hospitalId,
      }).select('+storageKey');
      if (!doc) throw new AppError(404, 'Document not found.');
      const absPath = path.join(PRIVATE_DOC_DIR, doc.storageKey);
      const data = await fs.readFile(absPath);
      res.setHeader('Content-Type', doc.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${doc.originalFileName.replace(/"/g, '')}"`);
      res.send(data);
    } catch (err) {
      next(err);
    }
  },
);
