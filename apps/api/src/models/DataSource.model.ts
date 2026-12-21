import mongoose, { Schema, type Document } from 'mongoose';

export type DataSourceType =
  | 'GOVERNMENT_DIRECTORY'
  | 'OFFICIAL_HOSPITAL_WEBSITE'
  | 'VERIFIED_PROVIDER_API'
  | 'LICENSED_DATA_PROVIDER'
  | 'PHARMACY_PRICE_FEED'
  | 'OPENSTREETMAP'
  | 'MANUAL_VERIFIED';

export interface IDataSource extends Document {
  name: string;
  sourceType: DataSourceType;
  url?: string;
  dataCategories: string[];
  licensingNotes?: string;
  updateFrequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'MANUAL';
  status: 'ACTIVE' | 'PAUSED' | 'DISABLED';
  lastSuccessfulSyncAt?: Date | null;
  lastFailedSyncAt?: Date | null;
  lastError?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const dataSourceSchema = new Schema<IDataSource>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    sourceType: {
      type: String,
      enum: [
        'GOVERNMENT_DIRECTORY',
        'OFFICIAL_HOSPITAL_WEBSITE',
        'VERIFIED_PROVIDER_API',
        'LICENSED_DATA_PROVIDER',
        'PHARMACY_PRICE_FEED',
        'OPENSTREETMAP',
        'MANUAL_VERIFIED',
      ],
      required: true,
    },
    url: { type: String, trim: true },
    dataCategories: { type: [String], default: [] },
    licensingNotes: { type: String, trim: true, maxlength: 800 },
    updateFrequency: {
      type: String,
      enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'MANUAL'],
      default: 'MANUAL',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'PAUSED', 'DISABLED'],
      default: 'ACTIVE',
      index: true,
    },
    lastSuccessfulSyncAt: { type: Date, default: null },
    lastFailedSyncAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true },
);

export const DataSourceModel =
  (mongoose.models.DataSource as mongoose.Model<IDataSource>) ||
  mongoose.model<IDataSource>('DataSource', dataSourceSchema);
