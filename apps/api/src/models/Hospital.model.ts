import mongoose, { Schema, type Document } from 'mongoose';
import type { DataProvenance, GeoLocation, HospitalType } from '@medonly/shared-types';

export interface IHospital extends Document {
  name: string;
  hospitalType: HospitalType;
  address: string;
  locality?: string;
  city: string;
  state: string;
  pincode?: string;
  location?: GeoLocation;
  specialties: string[];
  facilities: string[];
  emergencyAvailable: boolean;
  phone?: string;
  website?: string;
  verifiedRating?: number | null;
  provenance: DataProvenance;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const provenanceSchema = new Schema(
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

const hospitalSchema = new Schema<IHospital>(
  {
    name: { type: String, required: true, trim: true, index: true },
    hospitalType: {
      type: String,
      enum: ['GOVERNMENT', 'PRIVATE', 'TRUST_CHARITABLE', 'CLINIC', 'DIAGNOSTIC_CENTER'],
      required: true,
      index: true,
    },
    address: { type: String, required: true, trim: true },
    locality: { type: String, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, trim: true, index: true },
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number] }, // [lng, lat]
    },
    specialties: { type: [String], default: [], index: true },
    facilities: { type: [String], default: [] },
    emergencyAvailable: { type: Boolean, default: false, index: true },
    phone: { type: String, trim: true },
    website: { type: String, trim: true },
    verifiedRating: { type: Number, min: 0, max: 5, default: null },
    provenance: { type: provenanceSchema, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

hospitalSchema.index({ location: '2dsphere' }, { sparse: true });

export const HospitalModel =
  (mongoose.models.Hospital as mongoose.Model<IHospital>) ||
  mongoose.model<IHospital>('Hospital', hospitalSchema);
