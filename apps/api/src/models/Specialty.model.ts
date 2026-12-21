import mongoose, { Schema, type Document } from 'mongoose';

export interface ISpecialty extends Document {
  code: string;
  name: string;
  description: string;
  keywords: string[];
  parentCategory?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const specialtySchema = new Schema<ISpecialty>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, unique: true, trim: true, index: true },
    description: { type: String, required: true, trim: true },
    keywords: { type: [String], default: [] },
    parentCategory: { type: String, trim: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const SpecialtyModel =
  (mongoose.models.Specialty as mongoose.Model<ISpecialty>) ||
  mongoose.model<ISpecialty>('Specialty', specialtySchema);
