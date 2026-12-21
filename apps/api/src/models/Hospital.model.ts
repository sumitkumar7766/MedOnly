import mongoose, { Schema, type Document } from 'mongoose';
import type { DataProvenance, GeoLocation, HospitalType } from '@medonly/shared-types';

export type GeolocationSource =
  | 'VERIFIED_GPS'
  | 'ADMIN_VERIFIED'
  | 'GEOCODING_PROVIDER'
  | 'SYNTHETIC_DEMO'
  | 'MANUAL';

export interface GeolocationMetadata {
  source: GeolocationSource;
  verified: boolean;
  accuracyMeters?: number | null;
  pendingReview?: boolean;
  rejectionReason?: string | null;
  updatedAt?: Date;
}

export interface IHospital extends Document {
  name: string;
  hospitalType: HospitalType;
  ownershipType?: 'GOVERNMENT' | 'PRIVATE' | 'TRUST_NON_PROFIT' | 'OTHER';
  facilityCategory?: string;
  yearEstablished?: number | null;
  description?: string;
  bedCount?: number | null;
  branchCount?: number | null;
  address: string;
  locality?: string;
  landmark?: string;
  district?: string;
  city: string;
  state: string;
  country?: string;
  pincode?: string;
  location?: GeoLocation;
  latitude?: number | null;
  longitude?: number | null;
  geolocationMetadata?: GeolocationMetadata;
  specialties: string[];
  facilities: string[];
  emergencyAvailable: boolean;
  phone?: string;
  website?: string;
  verifiedRating?: number | null;
  publicationStatus?: 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED';
  profileViews?: number;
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
    ownershipType: {
      type: String,
      enum: ['GOVERNMENT', 'PRIVATE', 'TRUST_NON_PROFIT', 'OTHER'],
      default: 'PRIVATE',
    },
    facilityCategory: { type: String, trim: true },
    yearEstablished: { type: Number, min: 1800, max: 2100, default: null },
    description: { type: String, trim: true, maxlength: 2000 },
    bedCount: { type: Number, min: 0, default: null },
    branchCount: { type: Number, min: 1, default: 1 },
    address: { type: String, required: true, trim: true },
    locality: { type: String, trim: true },
    landmark: { type: String, trim: true },
    district: { type: String, trim: true, default: 'Bhopal' },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: 'India' },
    pincode: { type: String, trim: true, index: true },
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: {
        type: [Number],
        validate: {
          validator(value: number[] | undefined) {
            if (!value || value.length === 0) return true;
            return (
              Array.isArray(value) &&
              value.length === 2 &&
              Number.isFinite(value[0]) &&
              Number.isFinite(value[1]) &&
              value[0] >= -180 &&
              value[0] <= 180 &&
              value[1] >= -90 &&
              value[1] <= 90
            );
          },
          message: 'Invalid geographic coordinates. Expected [longitude, latitude].',
        },
      },
    },
    latitude: { type: Number, min: -90, max: 90, default: null },
    longitude: { type: Number, min: -180, max: 180, default: null },
    geolocationMetadata: {
      source: {
        type: String,
        enum: [
          'VERIFIED_GPS',
          'ADMIN_VERIFIED',
          'GEOCODING_PROVIDER',
          'SYNTHETIC_DEMO',
          'MANUAL',
        ],
        default: 'MANUAL',
      },
      verified: { type: Boolean, default: false },
      accuracyMeters: { type: Number, min: 0, default: null },
      pendingReview: { type: Boolean, default: false },
      rejectionReason: { type: String, default: null },
      updatedAt: { type: Date, default: Date.now },
    },
    specialties: { type: [String], default: [], index: true },
    facilities: { type: [String], default: [] },
    emergencyAvailable: { type: Boolean, default: false, index: true },
    phone: { type: String, trim: true },
    website: { type: String, trim: true },
    verifiedRating: { type: Number, min: 0, max: 5, default: null },
    publicationStatus: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'UNPUBLISHED'],
      default: 'PUBLISHED',
      index: true,
    },
    profileViews: { type: Number, default: 0, min: 0 },
    provenance: { type: provenanceSchema, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

hospitalSchema.index({ location: '2dsphere' }, { sparse: true });

export const HospitalModel =
  (mongoose.models.Hospital as mongoose.Model<IHospital>) ||
  mongoose.model<IHospital>('Hospital', hospitalSchema);
