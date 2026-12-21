import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  DataProvenance,
  EstimateMode,
  HealthcareEstimateItem,
  HealthcareEstimateStatus,
} from '@medonly/shared-types';

export interface IHealthcareEstimate extends Document {
  userId: Types.ObjectId;
  mode: EstimateMode;
  serviceName: string;
  category: string;
  city: string;
  hospitalId?: Types.ObjectId | null;
  hospitalName?: string | null;
  hospitalType: string;
  roomCategory: string;
  duration?: number | null;
  currency: string;
  items: HealthcareEstimateItem[];
  subtotal: number;
  discount: number;
  confirmedInsuranceCoverage: number;
  netEstimatedCost: number;
  outOfPocketEstimate: number;
  minimumEstimate: number | null;
  maximumEstimate: number | null;
  estimateStatus: HealthcareEstimateStatus;
  dataSources: DataProvenance[];
  excludedExpenses: string[];
  missingInformation: string[];
  aiExplanation?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const estimateItemSchema = new Schema<HealthcareEstimateItem>(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, required: true, trim: true, maxlength: 100 },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'unit', trim: true, maxlength: 40 },
    unitPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    source: {
      type: String,
      enum: ['DATABASE', 'HOSPITAL_SUBMITTED', 'USER_PROVIDED', 'DEMO_ILLUSTRATIVE'],
      default: 'USER_PROVIDED',
    },
    notes: { type: String, trim: true, maxlength: 400 },
  },
  { _id: false },
);

const provenanceSchema = new Schema<DataProvenance>(
  {
    sourceName: { type: String, required: true },
    sourceType: { type: String, required: true },
    sourceUrl: { type: String },
    verificationStatus: {
      type: String,
      enum: [
        'VERIFIED',
        'HOSPITAL_PUBLISHED',
        'PROVIDER_ESTIMATE',
        'HISTORICAL',
        'UNVERIFIED',
        'DEMO_ILLUSTRATIVE',
      ],
      default: 'UNVERIFIED',
    },
    lastVerifiedAt: { type: String, default: null },
    lastUpdatedAt: { type: String, required: true },
  },
  { _id: false },
);

const healthcareEstimateSchema = new Schema<IHealthcareEstimate>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    mode: {
      type: String,
      enum: ['QUICK', 'CUSTOM', 'AI_ASSISTED'],
      default: 'CUSTOM',
    },
    serviceName: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, required: true, trim: true, maxlength: 100 },
    city: { type: String, required: true, trim: true, maxlength: 100, index: true },
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', default: null },
    hospitalName: { type: String, trim: true, default: null },
    hospitalType: { type: String, default: 'NOT_SURE', trim: true },
    roomCategory: { type: String, default: 'NOT_APPLICABLE', trim: true },
    duration: { type: Number, min: 0, default: null },
    currency: { type: String, default: 'INR' },
    items: { type: [estimateItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0, default: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    confirmedInsuranceCoverage: { type: Number, required: true, min: 0, default: 0 },
    netEstimatedCost: { type: Number, required: true, min: 0, default: 0 },
    outOfPocketEstimate: { type: Number, required: true, min: 0, default: 0 },
    minimumEstimate: { type: Number, min: 0, default: null },
    maximumEstimate: { type: Number, min: 0, default: null },
    estimateStatus: {
      type: String,
      enum: [
        'VERIFIED_ESTIMATE',
        'INDICATIVE_ESTIMATE',
        'USER_PROVIDED_ESTIMATE',
        'ILLUSTRATIVE_DEMO_ESTIMATE',
        'INSUFFICIENT_PRICING_DATA',
      ],
      default: 'USER_PROVIDED_ESTIMATE',
    },
    dataSources: { type: [provenanceSchema], default: [] },
    excludedExpenses: { type: [String], default: [] },
    missingInformation: { type: [String], default: [] },
    aiExplanation: { type: String, default: null, maxlength: 4000 },
  },
  { timestamps: true },
);

healthcareEstimateSchema.index({ userId: 1, updatedAt: -1 });
healthcareEstimateSchema.index({ userId: 1, city: 1 });

export const HealthcareEstimateModel =
  (mongoose.models.HealthcareEstimate as mongoose.Model<IHealthcareEstimate>) ||
  mongoose.model<IHealthcareEstimate>('HealthcareEstimate', healthcareEstimateSchema);
