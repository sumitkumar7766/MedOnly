import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type PharmacyAvailability = 'IN_STOCK' | 'OUT_OF_STOCK' | 'LIMITED' | 'UNAVAILABLE';

export interface IPharmacyPrice extends Document {
  medicineId: Types.ObjectId;
  pharmacyId?: Types.ObjectId | null;
  pharmacyName: string;
  mrp: number | null;
  sellingPrice: number | null;
  packSize: number;
  packUnit: string;
  currency: string;
  availability: PharmacyAvailability;
  source: string;
  purchaseUrl?: string | null;
  isVerified: boolean;
  isDemo: boolean;
  isActive: boolean;
  lastUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const pharmacyPriceSchema = new Schema<IPharmacyPrice>(
  {
    medicineId: {
      type: Schema.Types.ObjectId,
      ref: 'MedicineProduct',
      required: true,
      index: true,
    },
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: 'DataSource',
      default: null,
      index: true,
    },
    pharmacyName: { type: String, required: true, trim: true },
    mrp: { type: Number, min: 0, default: null },
    sellingPrice: { type: Number, min: 0, default: null },
    packSize: { type: Number, required: true, min: 1 },
    packUnit: { type: String, required: true, trim: true },
    currency: { type: String, default: 'INR' },
    availability: {
      type: String,
      enum: ['IN_STOCK', 'OUT_OF_STOCK', 'LIMITED', 'UNAVAILABLE'],
      default: 'UNAVAILABLE',
    },
    source: { type: String, required: true, trim: true },
    purchaseUrl: { type: String, trim: true, default: null },
    isVerified: { type: Boolean, default: false, index: true },
    isDemo: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    lastUpdatedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

pharmacyPriceSchema.index({ medicineId: 1, isActive: 1, sellingPrice: 1 });
pharmacyPriceSchema.index({ medicineId: 1, pharmacyName: 1, packSize: 1, packUnit: 1 });
pharmacyPriceSchema.index({ medicineId: 1, lastUpdatedAt: -1 });

export const PharmacyPriceModel =
  (mongoose.models.PharmacyPrice as mongoose.Model<IPharmacyPrice>) ||
  mongoose.model<IPharmacyPrice>('PharmacyPrice', pharmacyPriceSchema);
