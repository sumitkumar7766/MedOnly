import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  AiCostResultCard,
  AiDoctorResultCard,
  AiGuidanceBlock,
  AiHospitalResultCard,
  AiIntent,
  AiLanguage,
  AiMedicineResultCard,
  AiSourceRef,
  ChatRole,
  SafetyMetadata,
  SpecialtySuggestion,
} from '@medonly/shared-types';

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  role: ChatRole;
  content: string;
  intent?: AiIntent;
  language?: AiLanguage;
  emergency?: boolean;
  safetyMetadata: SafetyMetadata;
  guidance?: AiGuidanceBlock | null;
  suggestedSpecialties?: SpecialtySuggestion[];
  followUpQuestions?: string[];
  hospitalResults?: AiHospitalResultCard[];
  costResults?: AiCostResultCard[];
  doctorResults?: AiDoctorResultCard[];
  medicineResults?: AiMedicineResultCard[];
  sources?: AiSourceRef[];
  limitations?: string[];
  llmModel?: string | null;
  usage?: Record<string, unknown>;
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
    content: { type: String, required: true, maxlength: 16000 },
    intent: { type: String },
    language: { type: String, enum: ['english', 'hindi', 'hinglish'] },
    emergency: { type: Boolean, default: false },
    safetyMetadata: {
      level: { type: String, enum: ['NORMAL', 'URGENT', 'EMERGENCY'], default: 'NORMAL' },
      triggeredRules: { type: [String], default: [] },
      notice: { type: String, default: null },
    },
    guidance: { type: Schema.Types.Mixed, default: null },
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
    hospitalResults: { type: [Schema.Types.Mixed], default: [] },
    costResults: { type: [Schema.Types.Mixed], default: [] },
    doctorResults: { type: [Schema.Types.Mixed], default: [] },
    medicineResults: { type: [Schema.Types.Mixed], default: [] },
    sources: { type: [Schema.Types.Mixed], default: [] },
    limitations: { type: [String], default: [] },
    llmModel: { type: String, default: null },
    usage: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

export const MessageModel =
  (mongoose.models.Message as mongoose.Model<IMessage>) ||
  mongoose.model<IMessage>('Message', messageSchema);
