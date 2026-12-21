import type { NextFunction, Request, Response } from 'express';
import type { HospitalMembershipRole } from '@medonly/shared-types';
import {
  HospitalApplicationModel,
  HospitalMembershipModel,
} from '../models/HospitalPortal.model';
import { AppError } from '../utils/apiResponse';

export interface HospitalRequestContext {
  hospitalId: string;
  membershipId: string;
  membershipRole: HospitalMembershipRole;
  permissions: string[];
  applicationStatus?: string;
}

declare global {
  namespace Express {
    interface Request {
      hospitalContext?: HospitalRequestContext;
    }
  }
}

export function requireHospitalMembership(
  allowedRoles?: HospitalMembershipRole[],
  options: { requireApproved?: boolean } = {},
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required.');
      }

      if (!['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'].includes(req.user.role)) {
        throw new AppError(403, 'Hospital portal account required.');
      }

      const membership = await HospitalMembershipModel.findOne({
        userId: req.user.id,
        status: 'ACTIVE',
      }).lean();

      if (!membership) {
        throw new AppError(403, 'No active hospital membership found for this account.');
      }

      if (allowedRoles && !allowedRoles.includes(membership.role)) {
        throw new AppError(
          403,
          `This action requires one of: ${allowedRoles.join(', ')}.`,
        );
      }

      const app = await HospitalApplicationModel.findOne({
        hospitalId: membership.hospitalId,
      })
        .select('status')
        .sort({ createdAt: -1 })
        .lean();

      if (options.requireApproved) {
        if (!app || app.status !== 'APPROVED') {
          throw new AppError(
            403,
            `Hospital application is not approved yet (current status: ${app?.status || 'DRAFT'}).`,
          );
        }
      }

      req.hospitalContext = {
        hospitalId: membership.hospitalId.toString(),
        membershipId: membership._id.toString(),
        membershipRole: membership.role,
        permissions: membership.permissions ?? [],
        applicationStatus: app?.status,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
