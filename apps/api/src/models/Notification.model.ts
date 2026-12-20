import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { NotificationCategory } from '@medonly/shared-types';

export interface INotification extends Document {
  userId: Types.ObjectId;
  category: NotificationCategory;
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['BILL_STATUS', 'BUDGET', 'SAVED_ITEM', 'SECURITY', 'ACCOUNT', 'SYSTEM'],
      default: 'SYSTEM',
    },
    title: { type: String, required: true, maxlength: 140 },
    message: { type: String, required: true, maxlength: 500 },
    isRead: { type: Boolean, default: false, index: true },
    link: { type: String, maxlength: 200 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const NotificationModel =
  (mongoose.models.Notification as mongoose.Model<INotification>) ||
  mongoose.model<INotification>('Notification', notificationSchema);
