import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  HospitalApplicationStatus,
  HospitalMembershipRole,
} from '@medonly/shared-types';

// ============================================================================
// 1. Hospital Membership (Links Users <-> Hospital Organization)
// ============================================================================
export interface IHospitalMembership extends Document {
  userId: Types.ObjectId;
  hospitalId: Types.ObjectId;
  role: HospitalMembershipRole;
  permissions: string[];
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
  invitedBy?: Types.ObjectId | null;
  joinedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const hospitalMembershipSchema = new Schema<IHospitalMembership>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    role: {
      type: String,
      enum: ['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER', 'HOSPITAL_DATA_MANAGER', 'HOSPITAL_VIEWER'],
      required: true,
    },
    permissions: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['ACTIVE', 'INVITED', 'SUSPENDED'],
      default: 'ACTIVE',
      index: true,
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

hospitalMembershipSchema.index({ userId: 1, hospitalId: 1 }, { unique: true });

export const HospitalMembershipModel =
  (mongoose.models.HospitalMembership as mongoose.Model<IHospitalMembership>) ||
  mongoose.model<IHospitalMembership>('HospitalMembership', hospitalMembershipSchema);

// ============================================================================
// 2. Hospital Application (Onboarding, Verification & Review Workflow)
// ============================================================================
export interface IReviewHistoryEntry {
  action: string;
  actorId?: Types.ObjectId | null;
  actorRole?: string;
  fromStatus?: string;
  toStatus?: string;
  note?: string;
  createdAt: Date;
}

export interface IHospitalApplication extends Document {
  applicationId: string;
  hospitalId: Types.ObjectId;
  submittedByUserId: Types.ObjectId;
  status: HospitalApplicationStatus;
  currentStep: number;
  draftData: Record<string, unknown>;
  representative: {
    fullName: string;
    designation: string;
    officialEmail: string;
    mobileNumber: string;
    alternateContact?: string;
    authorityConfirmed: boolean;
  };
  emailVerified: boolean;
  mobileVerified: boolean;
  correctionFields: string[];
  publicNotes?: string | null;
  internalNotes?: string | null;
  rejectionReason?: string | null;
  assignedReviewerId?: Types.ObjectId | null;
  submittedAt?: Date | null;
  approvedAt?: Date | null;
  rejectedAt?: Date | null;
  termsAcceptedAt?: Date | null;
  privacyAcceptedAt?: Date | null;
  authorizationDeclaredAt?: Date | null;
  reviewHistory: IReviewHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const reviewHistorySchema = new Schema<IReviewHistoryEntry>(
  {
    action: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String },
    fromStatus: { type: String },
    toStatus: { type: String },
    note: { type: String, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const hospitalApplicationSchema = new Schema<IHospitalApplication>(
  {
    applicationId: { type: String, required: true, unique: true, index: true },
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    submittedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'EMAIL_VERIFICATION_PENDING',
        'MOBILE_VERIFICATION_PENDING',
        'SUBMITTED',
        'UNDER_REVIEW',
        'NEEDS_CORRECTION',
        'APPROVED',
        'REJECTED',
        'SUSPENDED',
      ],
      default: 'DRAFT',
      index: true,
    },
    currentStep: { type: Number, default: 1, min: 1, max: 7 },
    draftData: { type: Schema.Types.Mixed, default: {} },
    representative: {
      fullName: { type: String, required: true, trim: true },
      designation: { type: String, required: true, trim: true },
      officialEmail: { type: String, required: true, lowercase: true, trim: true },
      mobileNumber: { type: String, required: true, trim: true },
      alternateContact: { type: String, trim: true },
      authorityConfirmed: { type: Boolean, default: false },
    },
    emailVerified: { type: Boolean, default: false },
    mobileVerified: { type: Boolean, default: false },
    correctionFields: { type: [String], default: [] },
    publicNotes: { type: String, default: null, maxlength: 1000 },
    internalNotes: { type: String, default: null, select: false, maxlength: 2000 },
    rejectionReason: { type: String, default: null, maxlength: 1000 },
    assignedReviewerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    submittedAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    termsAcceptedAt: { type: Date, default: null },
    privacyAcceptedAt: { type: Date, default: null },
    authorizationDeclaredAt: { type: Date, default: null },
    reviewHistory: { type: [reviewHistorySchema], default: [] },
  },
  { timestamps: true },
);

export const HospitalApplicationModel =
  (mongoose.models.HospitalApplication as mongoose.Model<IHospitalApplication>) ||
  mongoose.model<IHospitalApplication>('HospitalApplication', hospitalApplicationSchema);

// ============================================================================
// 3. Hospital Document (Private Storage Metadata)
// ============================================================================
export interface IHospitalDocument extends Document {
  applicationId: Types.ObjectId;
  hospitalId: Types.ObjectId;
  documentType: string;
  documentNumber?: string;
  issuingAuthority?: string;
  issueDate?: string;
  expiryDate?: string;
  originalFileName: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  reviewStatus: 'PENDING' | 'APPROVED' | 'NEEDS_CORRECTION' | 'REJECTED';
  reviewNote?: string | null;
  uploadedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const hospitalDocumentSchema = new Schema<IHospitalDocument>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'HospitalApplication',
      required: true,
      index: true,
    },
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    documentType: { type: String, required: true, trim: true },
    documentNumber: { type: String, trim: true },
    issuingAuthority: { type: String, trim: true },
    issueDate: { type: String, trim: true },
    expiryDate: { type: String, trim: true },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true, select: false },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    reviewStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'NEEDS_CORRECTION', 'REJECTED'],
      default: 'PENDING',
    },
    reviewNote: { type: String, default: null },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export const HospitalDocumentModel =
  (mongoose.models.HospitalDocument as mongoose.Model<IHospitalDocument>) ||
  mongoose.model<IHospitalDocument>('HospitalDocument', hospitalDocumentSchema);

// ============================================================================
// 4. Verification Token (Email Link Token & Hashed Mobile OTP)
// ============================================================================
export interface IVerificationToken extends Document {
  userId: Types.ObjectId;
  applicationId?: Types.ObjectId | null;
  channel: 'EMAIL' | 'MOBILE';
  target: string;
  tokenHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  usedAt?: Date | null;
  lastSentAt: Date;
  createdAt: Date;
}

const verificationTokenSchema = new Schema<IVerificationToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'HospitalApplication', default: null },
    channel: { type: String, enum: ['EMAIL', 'MOBILE'], required: true, index: true },
    target: { type: String, required: true, trim: true },
    tokenHash: { type: String, required: true, index: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    usedAt: { type: Date, default: null },
    lastSentAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const VerificationTokenModel =
  (mongoose.models.VerificationToken as mongoose.Model<IVerificationToken>) ||
  mongoose.model<IVerificationToken>('VerificationToken', verificationTokenSchema);

// ============================================================================
// 5. Hospital Staff Invitation
// ============================================================================
export interface IHospitalInvitation extends Document {
  hospitalId: Types.ObjectId;
  email: string;
  role: HospitalMembershipRole;
  tokenHash: string;
  invitedBy: Types.ObjectId;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  expiresAt: Date;
  acceptedAt?: Date | null;
  createdAt: Date;
}

const hospitalInvitationSchema = new Schema<IHospitalInvitation>(
  {
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    role: {
      type: String,
      enum: ['HOSPITAL_ADMIN', 'HOSPITAL_MANAGER', 'HOSPITAL_DATA_MANAGER', 'HOSPITAL_VIEWER'],
      required: true,
    },
    tokenHash: { type: String, required: true, unique: true, index: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED'],
      default: 'PENDING',
    },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const HospitalInvitationModel =
  (mongoose.models.HospitalInvitation as mongoose.Model<IHospitalInvitation>) ||
  mongoose.model<IHospitalInvitation>('HospitalInvitation', hospitalInvitationSchema);

// ============================================================================
// 6. Hospital Audit Log (Immutable per-hospital trail)
// ============================================================================
export interface IHospitalAuditLog extends Document {
  hospitalId: Types.ObjectId;
  applicationId?: Types.ObjectId | null;
  actorId?: Types.ObjectId | null;
  action: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const hospitalAuditLogSchema = new Schema<IHospitalAuditLog>(
  {
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'HospitalApplication', default: null },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true },
    summary: { type: String, required: true, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

hospitalAuditLogSchema.index({ hospitalId: 1, createdAt: -1 });

export const HospitalAuditLogModel =
  (mongoose.models.HospitalAuditLog as mongoose.Model<IHospitalAuditLog>) ||
  mongoose.model<IHospitalAuditLog>('HospitalAuditLog', hospitalAuditLogSchema);
