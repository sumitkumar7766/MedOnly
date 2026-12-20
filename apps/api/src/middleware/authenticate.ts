import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../utils/tokens';
import { AppError } from '../utils/apiResponse';
import { UserModel } from '../models/User.model';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Authentication token missing.');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'Invalid or expired access token.');
    }

    const user = await UserModel.findById(payload.sub).select('role isActive').lean();
    if (!user || !user.isActive) {
      throw new AppError(401, 'Account is unavailable or deactivated.');
    }

    req.user = {
      id: user._id.toString(),
      role: user.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}
