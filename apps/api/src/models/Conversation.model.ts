import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ConversationContextState } from '@medonly/shared-types';

export interface IConversation extends Document {
  userId: Types.ObjectId;
  title: string;
  status: 'ACTIVE' | 'ARCHIVED';
  contextState: ConversationContextState;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], default: 'ACTIVE' },
    contextState: { type: Schema.Types.Mixed, default: {} },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

conversationSchema.index({ userId: 1, lastMessageAt: -1 });

export const ConversationModel =
  (mongoose.models.Conversation as mongoose.Model<IConversation>) ||
  mongoose.model<IConversation>('Conversation', conversationSchema);
