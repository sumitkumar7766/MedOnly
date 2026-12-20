import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{7,18}$/, 'Please enter a valid phone number.')
      .optional()
      .or(z.literal('')),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.').optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
    address: z.string().trim().max(300).optional(),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    pincode: z.string().trim().max(12).optional(),
    notificationPreferences: z
      .object({
        inApp: z.boolean().optional(),
        email: z.boolean().optional(),
        billUpdates: z.boolean().optional(),
        budgetAlerts: z.boolean().optional(),
        securityAlerts: z.boolean().optional(),
      })
      .optional(),
  })
  .strict(); // Rejects role, isActive, passwordHash, verification flags!

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128)
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
    .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
});
