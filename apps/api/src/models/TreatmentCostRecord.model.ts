import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { CostComponent, DataProvenance, PricingType, RoomCategory } from '@medonly/shared-types';

export interface ITreatmentCostRecord extends Document {
  hospitalId?: Types.ObjectId | null;
  treatmentId: Types.ObjectId;
  city: string;
  state: string;
  roomCategory: RoomCategory;
  costComponents: CostComponent[];
  excludedComponents: string[];
  minimumCost: number;
  maximumCost: number;
  currency: string;
  pricingType: PricingType;
  effectiveFrom: Date;
  effectiveTo?: Date | null;
  provenance: DataProvenance;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const costComponentSchema = new Schema<CostComponent>(
  {
    name: { type: String, required: true },
    label: { type: String, required: true },
    minimumAmount: { type: Number, required: true, min: 0 },
    maximumAmount: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 1, min: 0 },
    unit: { type: String },
    mandatory: { type: Boolean, default: true },
    description: { type: String },
  },
  { _id: false },
);

const treatmentCostRecordSchema = new Schema<ITreatmentCostRecord>(
  {
    hospitalId: { type: Schema.Types.ObjectId, ref: 'Hospital', default: null, index: true },
    treatmentId: { type: Schema.Types.ObjectId, ref: 'Treatment', required: true, index: true },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true },
    roomCategory: {
      type: String,
      enum: ['GENERAL_WARD', 'SHARED_ROOM', 'PRIVATE_ROOM', 'DELUXE_ROOM', 'ICU'],
      required: true,
      index: true,
    },
    costComponents: { type: [costComponentSchema], default: [] },
    excludedComponents: { type: [String], default: [] },
    minimumCost: { type: Number, required: true, min: 0 },
    maximumCost: { type: Number, required: true, min: 0 },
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
    effectiveFrom: { type: Date, default: Date.now },
    effectiveTo: { type: Date, default: null },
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
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

treatmentCostRecordSchema.index({ treatmentId: 1, city: 1, roomCategory: 1 });

export const TreatmentCostRecordModel =
  (mongoose.models.TreatmentCostRecord as mongoose.Model<ITreatmentCostRecord>) ||
  mongoose.model<ITreatmentCostRecord>('TreatmentCostRecord', treatmentCostRecordSchema);
