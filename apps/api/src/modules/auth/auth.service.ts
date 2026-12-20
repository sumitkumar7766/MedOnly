import mongoose from 'mongoose';
import type { PublicUser, UserRole } from '@medonly/shared-types';
import { UserModel } from '../../models/User.model';
import { SessionModel } from '../../models/Session.model';
import { PasswordResetTokenModel } from '../../models/PasswordResetToken.model';
import { NotificationModel } from '../../models/Notification.model';
import { AppError } from '../../utils/apiResponse';
import { hashPassword, verifyPassword } from '../../utils/password';
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokens';
import { sendEmail } from '../../utils/email';
import { env } from '../../config/environment';
import { logger } from '../../utils/logger';

async function issueSessionTokens(
  userId: string,
  role: UserRole,
  deviceInfo?: string,
): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
  const sessionId = new mongoose.Types.ObjectId().toString();
  const { token: refreshToken, expiresAt } = signRefreshToken(userId, sessionId);

  await SessionModel.create({
    _id: sessionId,
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt,
    deviceInfo,
  });

  const accessToken = signAccessToken(userId, role);
  return { accessToken, refreshToken, expiresAt };
}

export async function registerPatient(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  deviceInfo?: string;
}): Promise<{ user: PublicUser; accessToken: string; refreshToken: string; expiresAt: Date }> {
  const email = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email }).lean();
  if (existing) {
    throw new AppError(409, 'An account with this email address already exists.');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.create({
    fullName: input.fullName.trim(),
    email,
    phone: input.phone?.trim() || undefined,
    passwordHash,
    role: 'PATIENT', // Always enforced server-side
  });

  await NotificationModel.create({
    userId: user._id,
    category: 'ACCOUNT',
    title: 'Welcome to MedOnly',
    message:
      'Your account is ready. Explore hospitals, estimate treatment costs, or organize your healthcare budget.',
    link: '/patient/dashboard',
  });

  const tokens = await issueSessionTokens(user._id.toString(), user.role, input.deviceInfo);
  return {
    user: user.toPublicUser(),
    ...tokens,
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
  expectedRole?: UserRole;
  deviceInfo?: string;
}): Promise<{ user: PublicUser; accessToken: string; refreshToken: string; expiresAt: Date }> {
  const email = input.email.trim().toLowerCase();
  const user = await UserModel.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new AppError(403, 'This account has been deactivated. Please contact support.');
  }

  if (input.expectedRole && user.role !== input.expectedRole) {
    throw new AppError(403, 'This account is not authorized for the requested portal.');
  }

  const tokens = await issueSessionTokens(user._id.toString(), user.role, input.deviceInfo);
  return {
    user: user.toPublicUser(),
    ...tokens,
  };
}

export async function rotateRefreshToken(
  rawRefreshToken: string,
  deviceInfo?: string,
): Promise<{ user: PublicUser; accessToken: string; refreshToken: string; expiresAt: Date }> {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token.');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const session = await SessionModel.findOne({ _id: payload.sid, tokenHash });

  if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
    throw new AppError(401, 'Session is invalid, expired, or revoked.');
  }

  const user = await UserModel.findById(session.userId);
  if (!user || !user.isActive) {
    throw new AppError(401, 'Account is unavailable or deactivated.');
  }

  // Revoke previous session (rotation prevents replay)
  session.revokedAt = new Date();
  await session.save();

  const tokens = await issueSessionTokens(user._id.toString(), user.role, deviceInfo);
  return {
    user: user.toPublicUser(),
    ...tokens,
  };
}

export async function revokeSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await SessionModel.findOneAndUpdate(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

export async function requestPasswordReset(emailInput: string): Promise<{
  emailDelivered: boolean;
  message: string;
}> {
  const email = emailInput.trim().toLowerCase();
  const user = await UserModel.findOne({ email, isActive: true });

  // Generic response to prevent account enumeration
  const genericMessage =
    'If an account exists for that email address, password reset instructions have been prepared.';

  if (!user) {
    return { emailDelivered: false, message: genericMessage };
  }

  // Invalidate prior unused reset tokens
  await PasswordResetTokenModel.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: new Date() } },
  );

  const rawToken = generateOpaqueToken(32);
  await PasswordResetTokenModel.create({
    userId: user._id,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });

  const resetUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const emailResult = await sendEmail({
    to: user.email,
    subject: 'MedOnly — Password Reset Request',
    text: `You requested a password reset for your MedOnly account. Use this link within 30 minutes:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
  });

  if (!emailResult.sent && env.isDev) {
    logger.info('Development password reset token generated (SMTP not configured)', {
      userId: user._id.toString(),
      expiresInMinutes: 30,
    });
  }

  return {
    emailDelivered: emailResult.sent,
    message: genericMessage,
  };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const resetDoc = await PasswordResetTokenModel.findOne({ tokenHash });

  if (!resetDoc || resetDoc.usedAt || resetDoc.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'Reset token is invalid or expired.');
  }

  const user = await UserModel.findById(resetDoc.userId);
  if (!user || !user.isActive) {
    throw new AppError(400, 'Unable to reset password for this account.');
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  resetDoc.usedAt = new Date();
  await resetDoc.save();

  // Revoke all active refresh sessions after password reset
  await SessionModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  await NotificationModel.create({
    userId: user._id,
    category: 'SECURITY',
    title: 'Password updated',
    message: 'Your MedOnly password was reset and all previous sessions were signed out.',
  });
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError(404, 'User not found.');
  }
  return user.toPublicUser();
}
