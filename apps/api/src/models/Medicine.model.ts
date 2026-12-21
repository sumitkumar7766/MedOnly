import mongoose, { Schema, type Document } from 'mongoose';
import type { DataProvenance, MedicineIngredient } from '@medonly/shared-types';

export interface IMedicineProduct extends Document {
  medicineId: string;
  name?: string;
  brandName: string;
  genericName: string;
  isGeneric?: boolean;
  category?: string;
  description?: string;
  activeIngredients: MedicineIngredient[];
  dosageForm: string;
  route: string;
  releaseType: string;
  isCombination: boolean;
  narrowTherapeuticIndex: boolean;
  packSize: number;
  packUnit: string;
  manufacturer: string;
  regulatoryCode?: string;
  regulatoryStatus?: string;
  price: number | null;
  currency: string;
  pharmacyProvider?: string;
  inStock: boolean | null;
  dataSource?: string;
  isDemo?: boolean;
  lastUpdatedAt?: Date;
  provenance: DataProvenance;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ingredientSchema = new Schema<MedicineIngredient>(
  {
    name: { type: String, required: true, trim: true },
    strength: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const medicineProductSchema = new Schema<IMedicineProduct>(
  {
    medicineId: { type: String, required: true, index: true },
    name: { type: String, trim: true, index: true },
    brandName: { type: String, required: true, trim: true, index: true },
    genericName: { type: String, required: true, trim: true, index: true },
    isGeneric: { type: Boolean, default: false, index: true },
    category: { type: String, trim: true, index: true },
    description: { type: String, trim: true, maxlength: 1000 },
    activeIngredients: { type: [ingredientSchema], required: true },
    dosageForm: { type: String, required: true, trim: true, index: true },
    route: { type: String, required: true, trim: true },
    releaseType: { type: String, required: true, trim: true, default: 'IMMEDIATE' },
    isCombination: { type: Boolean, default: false },
    narrowTherapeuticIndex: { type: Boolean, default: false },
    packSize: { type: Number, required: true, min: 1 },
    packUnit: { type: String, required: true, trim: true },
    manufacturer: { type: String, required: true, trim: true, index: true },
    regulatoryCode: { type: String, trim: true },
    regulatoryStatus: { type: String, trim: true },
    price: { type: Number, min: 0, default: null, index: true },
    currency: { type: String, default: 'INR' },
    pharmacyProvider: { type: String, trim: true },
    inStock: { type: Boolean, default: null },
    dataSource: { type: String, trim: true },
    isDemo: { type: Boolean, default: false, index: true },
    lastUpdatedAt: { type: Date },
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

medicineProductSchema.index({
  'activeIngredients.name': 1,
  'activeIngredients.strength': 1,
  dosageForm: 1,
});
medicineProductSchema.index({ isActive: 1, category: 1, dosageForm: 1 });
medicineProductSchema.index({ isActive: 1, 'provenance.verificationStatus': 1 });
medicineProductSchema.index({ updatedAt: -1 });

export const MedicineProductModel =
  (mongoose.models.MedicineProduct as mongoose.Model<IMedicineProduct>) ||
  mongoose.model<IMedicineProduct>('MedicineProduct', medicineProductSchema);
