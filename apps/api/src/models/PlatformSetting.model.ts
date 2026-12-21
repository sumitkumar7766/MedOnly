import mongoose, { Schema, type Document } from 'mongoose';

export interface IPlatformSetting extends Document {
  key: string;
  brandName: string;
  tagline: string;
  defaultCurrency: string;
  supportedLanguages: string[];
  maintenanceMode: boolean;
  dataRetentionDays: number;
  sessionMaxMinutes: number;
  featureFlags: {
    aiAssistant: boolean;
    billAnalyzer: boolean;
    medicineOptimizer: boolean;
    costEstimator: boolean;
    hospitalDiscovery: boolean;
  };
  updatedBy?: string;
  updatedAt: Date;
}

const platformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: { type: String, unique: true, default: 'global' },
    brandName: { type: String, default: 'MedOnly' },
    tagline: { type: String, default: 'Better Healthcare. Smarter Decisions. Lower Costs.' },
    defaultCurrency: { type: String, default: 'INR' },
    supportedLanguages: { type: [String], default: ['en', 'hi', 'hinglish'] },
    maintenanceMode: { type: Boolean, default: false },
    dataRetentionDays: { type: Number, default: 365, min: 30, max: 3650 },
    sessionMaxMinutes: { type: Number, default: 15, min: 5, max: 120 },
    featureFlags: {
      aiAssistant: { type: Boolean, default: true },
      billAnalyzer: { type: Boolean, default: true },
      medicineOptimizer: { type: Boolean, default: true },
      costEstimator: { type: Boolean, default: true },
      hospitalDiscovery: { type: Boolean, default: true },
    },
    updatedBy: { type: String },
  },
  { timestamps: true },
);

export const PlatformSettingModel =
  (mongoose.models.PlatformSetting as mongoose.Model<IPlatformSetting>) ||
  mongoose.model<IPlatformSetting>('PlatformSetting', platformSettingSchema);
