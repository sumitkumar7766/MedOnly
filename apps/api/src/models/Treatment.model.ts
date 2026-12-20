import mongoose, { Schema, type Document } from 'mongoose';
import type { CostComponentName } from '@medonly/shared-types';

export interface ITreatment extends Document {
  code: string;
  name: string;
  category: string;
  specialty: string;
  description: string;
  clinicalContext?: string;
  typicalComponents: CostComponentName[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const treatmentSchema = new Schema<ITreatment>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    specialty: { type: String, required: true, trim: true, index: true },
    description: { type: String, required: true, trim: true },
    clinicalContext: { type: String, trim: true },
    typicalComponents: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const TreatmentModel =
  (mongoose.models.Treatment as mongoose.Model<ITreatment>) ||
  mongoose.model<ITreatment>('Treatment', treatmentSchema);
