import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { SavedItemType } from '@medonly/shared-types';

export interface ISavedItem extends Document {
  userId: Types.ObjectId;
  itemType: SavedItemType;
  itemId: Types.ObjectId;
  createdAt: Date;
}

const savedItemSchema = new Schema<ISavedItem>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    itemType: { type: String, enum: ['HOSPITAL', 'DOCTOR', 'MEDICINE'], required: true },
    itemId: { type: Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

savedItemSchema.index({ userId: 1, itemType: 1, itemId: 1 }, { unique: true });

export const SavedItemModel =
  (mongoose.models.SavedItem as mongoose.Model<ISavedItem>) ||
  mongoose.model<ISavedItem>('SavedItem', savedItemSchema);
