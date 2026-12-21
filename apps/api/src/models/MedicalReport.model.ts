import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  MedicalReportCostSummary,
  MedicalReportFileMeta,
  MedicalReportStatus,
  MedicalReportStructuredAnalysis,
} from '@medonly/shared-types';

export interface IMedicalReport extends Document {
  userId: Types.ObjectId;
  title: string;
  reportType: string;
  files: MedicalReportFileMeta[];
  storageKeys: string[];
  reportDate?: Date | null;
  uploadedAt: Date;
  processingStatus: MedicalReportStatus;
  ocrStatus: 'PENDING' | 'COMPLETED' | 'LOW_CONFIDENCE' | 'UNAVAILABLE' | 'FAILED';
  analysisStatus: 'PENDING' | 'COMPLETED' | 'NEEDS_REVIEW' | 'FAILED';
  selectedLanguage: string;
  userNote?: string | null;
  extractedText?: string | null;
  structuredAnalysis?: MedicalReportStructuredAnalysis | null;
  simplificationText?: string | null;
  costEstimate?: MedicalReportCostSummary | null;
  followUpHistory: Array<{
    question: string;
    answer: string;
    createdAt: Date;
  }>;
  aiProvider?: string | null;
  aiModel?: string | null;
  errorMessage?: string | null;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const fileMetaSchema = new Schema<MedicalReportFileMeta>(
  {
    fileId: { type: String, required: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    sha256: { type: String, required: true },
    pageNumber: { type: Number, default: null },
  },
  { _id: false },
);

const followUpSchema = new Schema(
  {
    question: { type: String, required: true, maxlength: 1000 },
    answer: { type: String, required: true, maxlength: 4000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const medicalReportSchema = new Schema<IMedicalReport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    reportType: { type: String, default: 'AUTO_DETECT', trim: true, maxlength: 80 },
    files: { type: [fileMetaSchema], default: [] },
    storageKeys: { type: [String], default: [] },
    reportDate: { type: Date, default: null },
    uploadedAt: { type: Date, default: Date.now },
    processingStatus: {
      type: String,
      enum: [
        'UPLOADED',
        'PROCESSING',
        'OCR_COMPLETED',
        'ANALYZING',
        'COMPLETED',
        'NEEDS_REVIEW',
        'FAILED',
      ],
      default: 'UPLOADED',
      index: true,
    },
    ocrStatus: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'LOW_CONFIDENCE', 'UNAVAILABLE', 'FAILED'],
      default: 'PENDING',
    },
    analysisStatus: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'NEEDS_REVIEW', 'FAILED'],
      default: 'PENDING',
    },
    selectedLanguage: { type: String, default: 'en', trim: true },
    userNote: { type: String, default: null, maxlength: 600 },
    extractedText: { type: String, default: null, maxlength: 50000 },
    structuredAnalysis: { type: Schema.Types.Mixed, default: null },
    simplificationText: { type: String, default: null, maxlength: 20000 },
    costEstimate: { type: Schema.Types.Mixed, default: null },
    followUpHistory: { type: [followUpSchema], default: [] },
    aiProvider: { type: String, default: null },
    aiModel: { type: String, default: null },
    errorMessage: { type: String, default: null },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

medicalReportSchema.index({ userId: 1, createdAt: -1 });
medicalReportSchema.index({ userId: 1, processingStatus: 1 });

export const MedicalReportModel =
  (mongoose.models.MedicalReport as mongoose.Model<IMedicalReport>) ||
  mongoose.model<IMedicalReport>('MedicalReport', medicalReportSchema);
