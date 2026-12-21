import type { NextFunction, Request, Response } from 'express';
import type { AdminSubRole } from '../models/User.model';
import { UserModel } from '../models/User.model';
import { AppError } from '../utils/apiResponse';

export const ADMIN_ROLE_PERMISSIONS: Record<AdminSubRole, string[]> = {
  SUPER_ADMIN: ['*'],
  OPERATIONS_ADMIN: [
    'analytics.view',
    'users.read',
    'users.update',
    'users.suspend',
    'hospitals.manage',
    'hospitals.verify',
    'doctors.manage',
    'doctors.verify',
    'specialties.manage',
    'notifications.manage',
    'audit.read',
  ],
  DATA_MANAGER: [
    'analytics.view',
    'hospitals.manage',
    'hospitals.verify',
    'doctors.manage',
    'doctors.verify',
    'specialties.manage',
    'treatments.manage',
    'pricing.manage',
    'pricing.approve',
    'medicines.manage',
    'sources.manage',
  ],
  BILLING_ADMIN: ['analytics.view', 'bills.monitor', 'ai.monitor', 'audit.read'],
  CONTENT_MANAGER: ['analytics.view', 'specialties.manage', 'notifications.manage'],
  ANALYST: ['analytics.view', 'users.read', 'audit.read'],
};

export function hasPermission(
  adminRole: AdminSubRole | undefined,
  customPermissions: string[] | undefined,
  required: string,
): boolean {
  const effectiveRole: AdminSubRole = adminRole || 'SUPER_ADMIN';
  const rolePerms = ADMIN_ROLE_PERMISSIONS[effectiveRole] || [];
  if (rolePerms.includes('*') || rolePerms.includes(required)) return true;
  if (customPermissions?.includes('*') || customPermissions?.includes(required)) return true;
  return false;
}

export function requirePermission(...required: string[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user || req.user.role !== 'ADMIN') {
        throw new AppError(403, 'Administrator access required.');
      }
      const user = await UserModel.findById(req.user.id)
        .select('adminRole permissions isActive')
        .lean();
      if (!user || !user.isActive) {
        throw new AppError(401, 'Administrator account unavailable.');
      }
      const allowed = required.every((perm) =>
        hasPermission(user.adminRole, user.permissions, perm),
      );
      if (!allowed) {
        throw new AppError(
          403,
          `Missing required permission: ${required.join(', ')}`,
        );
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
