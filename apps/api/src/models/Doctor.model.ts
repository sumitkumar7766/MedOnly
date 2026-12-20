import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { DataProvenance } from '@medonly/shared-types';

export interface IDoctor extends Document {
  fullName: string;
  profileImage?: string;
  specialty: string;
  qualifications: string[];
  experienceYears?: number | null;
  hospitalIds: Types.ObjectId[];
  consultationAddress?: string;
  city: string;
  state: string;
  consultationType: ('IN_PERSON' | 'TELECONSULT')[];
  languages: string[];
  consultationFee?: number | null;
  registrationNumber?: string;
  provenance: DataProvenance;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const doctorSchema = new Schema<IDoctor>(
  {
    fullName: { type: String, required: true, trim: true, index: true },
    profileImage: { type: String },
    specialty: { type: String, required: true, trim: true, index: true },
    qualifications: { type: [String], default: [] },
    experienceYears: { type: Number, min: 0, default: null },
    hospitalIds: [{ type: Schema.Types.ObjectId, ref: 'Hospital', index: true }],
    consultationAddress: { type: String, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true },
    consultationType: {
      type: [String],
      enum: ['IN_PERSON', 'TELECONSULT'],
      default: ['IN_PERSON'],
    },
    languages: { type: [String], default: [] },
    consultationFee: { type: Number, min: 0, default: null },
    registrationNumber: { type: String, trim: true },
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

export const DoctorModel =
  (mongoose.models.Doctor as mongoose.Model<IDoctor>) ||
  mongoose.model<IDoctor>('Doctor', doctorSchema);
