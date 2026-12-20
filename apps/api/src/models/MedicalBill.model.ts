import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  BillArithmeticValidation,
  BillChargeCategory,
  BillProcessingStatus,
  DuplicateReviewStatus,
  FindingSeverity,
} from '@medonly/shared-types';

export interface IMedicalBill extends Document {
  userId: Types.ObjectId;
  hospitalId?: Types.ObjectId | null;
  originalFileName: string;
  storageKey: string;
  fileType: string;
  fileSize: number;
  pageCount?: number | null;
  billNumber?: string | null;
  invoiceDate?: string | null;
  admissionDate?: string | null;
  dischargeDate?: string | null;
  patientName?: string | null;
  hospitalName?: string | null;
  currency: string;
  printedSubtotal: number | null;
  printedTax: number | null;
  printedDiscount: number | null;
  printedTotal: number | null;
  amountPaid: number | null;
  outstandingAmount: number | null;
  processingStatus: BillProcessingStatus;
  ocrProviderUsed?: string | null;
  processingError?: string | null;
  arithmeticValidation?: BillArithmeticValidation | null;
  aiExplanation?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const medicalBillSchema = new Schema<IMedicalBill>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', default: null },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true, select: false },
    fileType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    pageCount: { type: Number, default: null },
    billNumber: { type: String, default: null },
    invoiceDate: { type: String, default: null },
    admissionDate: { type: String, default: null },
    dischargeDate: { type: String, default: null },
    patientName: { type: String, default: null },
    hospitalName: { type: String, default: null },
    currency: { type: String, default: 'INR' },
    printedSubtotal: { type: Number, default: null },
    printedTax: { type: Number, default: null },
    printedDiscount: { type: Number, default: null },
    printedTotal: { type: Number, default: null },
    amountPaid: { type: Number, default: null },
    outstandingAmount: { type: Number, default: null },
    processingStatus: {
      type: String,
      enum: [
        'UPLOADED',
        'QUEUED',
        'PROCESSING',
        'OCR_COMPLETED',
        'EXTRACTION_COMPLETED',
        'ANALYSIS_COMPLETED',
        'FAILED',
      ],
      default: 'UPLOADED',
    },
    ocrProviderUsed: { type: String, default: null },
    processingError: { type: String, default: null },
    arithmeticValidation: { type: Schema.Types.Mixed, default: null },
    aiExplanation: { type: String, default: null },
  },
  { timestamps: true },
);

export const MedicalBillModel =
  (mongoose.models.MedicalBill as mongoose.Model<IMedicalBill>) ||
  mongoose.model<IMedicalBill>('MedicalBill', medicalBillSchema);

export interface IBillItem extends Document {
  billId: Types.ObjectId;
  originalDescription: string;
  normalizedDescription: string;
  category: BillChargeCategory;
  quantity: number | null;
  unit?: string;
  unitPrice: number | null;
  totalAmount: number | null;
  discount: number | null;
  tax: number | null;
  pageNumber: number | null;
  extractionConfidence: number | null;
  classificationSource: 'RULE_BASED' | 'AI_FALLBACK' | 'MANUAL';
  reviewStatus: 'AUTO' | 'REVIEWED' | 'CORRECTED' | 'UNREADABLE';
}

const billItemSchema = new Schema<IBillItem>(
  {
    billId: { type: Schema.Types.ObjectId, ref: 'MedicalBill', required: true, index: true },
    originalDescription: { type: String, required: true },
    normalizedDescription: { type: String, required: true },
    category: { type: String, default: 'UNCLASSIFIED' },
    quantity: { type: Number, default: null },
    unit: { type: String },
    unitPrice: { type: Number, default: null },
    totalAmount: { type: Number, default: null },
    discount: { type: Number, default: null },
    tax: { type: Number, default: null },
    pageNumber: { type: Number, default: null },
    extractionConfidence: { type: Number, default: null },
    classificationSource: {
      type: String,
      enum: ['RULE_BASED', 'AI_FALLBACK', 'MANUAL'],
      default: 'RULE_BASED',
    },
    reviewStatus: {
      type: String,
      enum: ['AUTO', 'REVIEWED', 'CORRECTED', 'UNREADABLE'],
      default: 'AUTO',
    },
  },
  { timestamps: true },
);

export const BillItemModel =
  (mongoose.models.BillItem as mongoose.Model<IBillItem>) ||
  mongoose.model<IBillItem>('BillItem', billItemSchema);

export interface IBillFinding extends Document {
  billId: Types.ObjectId;
  billItemIds: string[];
  findingType:
    | 'POSSIBLE_DUPLICATE'
    | 'ARITHMETIC_MISMATCH'
    | 'HIGH_QUANTITY'
    | 'NEGATIVE_VALUE'
    | 'TAX_DISCREPANCY'
    | 'UNCLASSIFIED_ITEM'
    | 'PRICE_OUTLIER'
    | 'LOW_CONFIDENCE';
  severity: FindingSeverity;
  description: string;
  reason: string;
  evidence: string;
  amountInvolved: number | null;
  detectionMethod: 'DETERMINISTIC' | 'RULE_SIMILARITY' | 'REFERENCE_COMPARISON';
  confidence: number | null;
  reviewStatus: DuplicateReviewStatus;
  suggestedAction: string;
  createdAt: Date;
  updatedAt: Date;
}

const billFindingSchema = new Schema<IBillFinding>(
  {
    billId: { type: Schema.Types.ObjectId, ref: 'MedicalBill', required: true, index: true },
    billItemIds: { type: [String], default: [] },
    findingType: { type: String, required: true },
    severity: {
      type: String,
      enum: ['INFORMATION', 'LOW', 'MEDIUM', 'HIGH'],
      required: true,
    },
    description: { type: String, required: true },
    reason: { type: String, required: true },
    evidence: { type: String, required: true },
    amountInvolved: { type: Number, default: null },
    detectionMethod: {
      type: String,
      enum: ['DETERMINISTIC', 'RULE_SIMILARITY', 'REFERENCE_COMPARISON'],
      default: 'DETERMINISTIC',
    },
    confidence: { type: Number, default: null },
    reviewStatus: {
      type: String,
      enum: ['POSSIBLE_DUPLICATE', 'NEEDS_REVIEW', 'CONFIRMED_DUPLICATE', 'NOT_DUPLICATE'],
      default: 'NEEDS_REVIEW',
    },
    suggestedAction: { type: String, required: true },
  },
  { timestamps: true },
);

export const BillFindingModel =
  (mongoose.models.BillFinding as mongoose.Model<IBillFinding>) ||
  mongoose.model<IBillFinding>('BillFinding', billFindingSchema);

export interface IBillAuditLog extends Document {
  billId: Types.ObjectId;
  userId: Types.ObjectId;
  action: string;
  fieldName: string;
  previousValue: unknown;
  newValue: unknown;
  createdAt: Date;
}

const billAuditLogSchema = new Schema<IBillAuditLog>(
  {
    billId: { type: Schema.Types.ObjectId, ref: 'MedicalBill', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    fieldName: { type: String, required: true },
    previousValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const BillAuditLogModel =
  (mongoose.models.BillAuditLog as mongoose.Model<IBillAuditLog>) ||
  mongoose.model<IBillAuditLog>('BillAuditLog', billAuditLogSchema);
