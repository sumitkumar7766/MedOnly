import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ChatRole, SafetyMetadata, SpecialtySuggestion } from '@medonly/shared-types';

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  role: ChatRole;
  content: string;
  safetyMetadata: SafetyMetadata;
  suggestedSpecialties?: SpecialtySuggestion[];
  followUpQuestions?: string[];
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true, maxlength: 8000 },
    safetyMetadata: {
      level: { type: String, enum: ['NORMAL', 'URGENT', 'EMERGENCY'], default: 'NORMAL' },
      triggeredRules: { type: [String], default: [] },
      notice: { type: String, default: null },
    },
    suggestedSpecialties: {
      type: [
        {
          specialty: String,
          reason: String,
          urgencyHint: { type: String, enum: ['NORMAL', 'URGENT', 'EMERGENCY'] },
        },
      ],
      default: [],
    },
    followUpQuestions: { type: [String], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

export const MessageModel =
  (mongoose.models.Message as mongoose.Model<IMessage>) ||
  mongoose.model<IMessage>('Message', messageSchema);
