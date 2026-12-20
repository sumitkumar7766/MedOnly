import { z } from 'zod';

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password is too long.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.');

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,18}$/, 'Please enter a valid phone number.')
    .optional()
    .or(z.literal('')),
  password: strongPassword,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  expectedRole: z.enum(['PATIENT', 'ADMIN']).optional(),
  deviceInfo: z.string().max(250).optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid reset token.'),
  newPassword: strongPassword,
});
