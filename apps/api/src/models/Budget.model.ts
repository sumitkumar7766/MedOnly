import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { BudgetExpenseCategory } from '@medonly/shared-types';

export interface IBudgetExpense {
  _id: Types.ObjectId;
  category: BudgetExpenseCategory;
  title: string;
  plannedAmount: number;
  actualAmount: number;
  status: 'PLANNED' | 'PAID' | 'CANCELLED';
  notes?: string;
  expenseDate: Date;
}

export interface IBudget extends Document {
  userId: Types.ObjectId;
  budgetName: string;
  currency: string;
  plannedAmount: number;
  actualAmount: number;
  startDate: Date;
  endDate?: Date;
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  expenses: Types.DocumentArray<IBudgetExpense>;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IBudgetExpense>({
  category: {
    type: String,
    enum: [
      'CONSULTATION',
      'DIAGNOSTICS',
      'TREATMENT',
      'HOSPITALIZATION',
      'MEDICINES',
      'FOLLOW_UP',
      'OTHER',
    ],
    required: true,
  },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  plannedAmount: { type: Number, required: true, min: 0 },
  actualAmount: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['PLANNED', 'PAID', 'CANCELLED'], default: 'PLANNED' },
  notes: { type: String, maxlength: 400 },
  expenseDate: { type: Date, default: Date.now },
});

const budgetSchema = new Schema<IBudget>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    budgetName: { type: String, required: true, trim: true, maxlength: 140 },
    currency: { type: String, default: 'INR' },
    plannedAmount: { type: Number, required: true, min: 0 },
    actualAmount: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date },
    status: { type: String, enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED'], default: 'ACTIVE' },
    expenses: { type: [expenseSchema], default: [] },
  },
  { timestamps: true },
);

budgetSchema.index({ userId: 1, createdAt: -1 });

export const BudgetModel =
  (mongoose.models.Budget as mongoose.Model<IBudget>) ||
  mongoose.model<IBudget>('Budget', budgetSchema);
