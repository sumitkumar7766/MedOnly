import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { DataProvenance, PricingType } from '@medonly/shared-types';

export interface IDiagnosticTest extends Document {
  code: string;
  name: string;
  category: string;
  description: string;
  sampleType?: string;
  isActive: boolean;
}

const diagnosticTestSchema = new Schema<IDiagnosticTest>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    description: { type: String, required: true },
    sampleType: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const DiagnosticTestModel =
  (mongoose.models.DiagnosticTest as mongoose.Model<IDiagnosticTest>) ||
  mongoose.model<IDiagnosticTest>('DiagnosticTest', diagnosticTestSchema);

export interface IDiagnosticCostRecord extends Document {
  diagnosticTestId: Types.ObjectId;
  providerName: string;
  hospitalId?: Types.ObjectId | null;
  city: string;
  minimumPrice: number;
  maximumPrice: number;
  currency: string;
  pricingType: PricingType;
  provenance: DataProvenance;
  isActive: boolean;
}

const diagnosticCostRecordSchema = new Schema<IDiagnosticCostRecord>(
  {
    diagnosticTestId: {
      type: Schema.Types.ObjectId,
      ref: 'DiagnosticTest',
      required: true,
      index: true,
    },
    providerName: { type: String, required: true, trim: true },
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', default: null },
    city: { type: String, required: true, trim: true, index: true },
    minimumPrice: { type: Number, required: true, min: 0 },
    maximumPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    pricingType: {
      type: String,
      enum: [
        'VERIFIED_ACTUAL',
        'HOSPITAL_PUBLISHED',
        'PROVIDER_ESTIMATE',
        'HISTORICAL',
        'ESTIMATED',
        'DEMO_ILLUSTRATIVE',
      ],
      required: true,
    },
    provenance: {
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
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const DiagnosticCostRecordModel =
  (mongoose.models.DiagnosticCostRecord as mongoose.Model<IDiagnosticCostRecord>) ||
  mongoose.model<IDiagnosticCostRecord>('DiagnosticCostRecord', diagnosticCostRecordSchema);
