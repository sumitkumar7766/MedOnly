import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@medonly/shared-types';
import { AppError } from '../utils/apiResponse';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'You do not have permission to access this resource.'));
      return;
    }
    next();
  };
}
