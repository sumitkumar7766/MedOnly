import mongoose, { Schema, type Document } from 'mongoose';
import type { Gender, NotificationPreferences, PublicUser, UserRole } from '@medonly/shared-types';

export type AdminSubRole =
  | 'SUPER_ADMIN'
  | 'OPERATIONS_ADMIN'
  | 'DATA_MANAGER'
  | 'BILLING_ADMIN'
  | 'CONTENT_MANAGER'
  | 'ANALYST';

export interface IUser extends Document {
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  adminRole?: AdminSubRole;
  permissions?: string[];
  profileImage?: string;
  dateOfBirth?: Date;
  gender?: Gender;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive: boolean;
  preferredLanguage?: 'en' | 'hi' | 'bn' | 'mr' | 'ta';
  failedLoginAttempts?: number;
  lockUntil?: Date | null;
  notificationPreferences: NotificationPreferences;
  createdAt: Date;
  updatedAt: Date;
  toPublicUser(): PublicUser;
}

const notificationPreferencesSchema = new Schema<NotificationPreferences>(
  {
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
    billUpdates: { type: Boolean, default: true },
    budgetAlerts: { type: Boolean, default: true },
    securityAlerts: { type: Boolean, default: true },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, trim: true, maxlength: 20 },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['PATIENT', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'ADMIN'],
      default: 'PATIENT',
      index: true,
    },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    adminRole: {
      type: String,
      enum: [
        'SUPER_ADMIN',
        'OPERATIONS_ADMIN',
        'DATA_MANAGER',
        'BILLING_ADMIN',
        'CONTENT_MANAGER',
        'ANALYST',
      ],
    },
    permissions: { type: [String], default: [] },
    profileImage: { type: String, trim: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'] },
    address: { type: String, trim: true, maxlength: 300 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    pincode: { type: String, trim: true, maxlength: 12 },
    isEmailVerified: { type: Boolean, default: false },
    isPhoneVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi', 'bn', 'mr', 'ta'],
      default: 'en',
    },
    notificationPreferences: { type: notificationPreferencesSchema, default: () => ({}) },
  },
  { timestamps: true },
);

userSchema.methods.toPublicUser = function toPublicUser(this: IUser): PublicUser {
  return {
    id: this._id.toString(),
    fullName: this.fullName,
    email: this.email,
    phone: this.phone,
    role: this.role,
    profileImage: this.profileImage,
    dateOfBirth: this.dateOfBirth ? this.dateOfBirth.toISOString().slice(0, 10) : undefined,
    gender: this.gender,
    address: this.address,
    city: this.city,
    state: this.state,
    pincode: this.pincode,
    isEmailVerified: this.isEmailVerified,
    isPhoneVerified: this.isPhoneVerified,
    isActive: this.isActive,
    preferredLanguage: this.preferredLanguage || 'en',
    notificationPreferences: this.notificationPreferences,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const UserModel =
  (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', userSchema);
