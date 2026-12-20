import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/environment';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import {
  getCurrentUser,
  loginUser,
  registerPatient,
  requestPasswordReset,
  resetPasswordWithToken,
  revokeSession,
  rotateRefreshToken,
} from './auth.service';

const REFRESH_COOKIE_NAME = 'medonly_refresh';

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: `${env.API_PREFIX}/auth`,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: `${env.API_PREFIX}/auth`,
  });
}

function shouldReturnRefreshTokenInBody(req: Request): boolean {
  const clientType = req.headers['x-client-type'];
  return typeof clientType === 'string' && clientType.toLowerCase() === 'mobile';
}

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await registerPatient({
      fullName: req.body.fullName,
      email: req.body.email,
      phone: req.body.phone,
      password: req.body.password,
      deviceInfo: req.headers['user-agent']?.slice(0, 240),
    });

    setRefreshCookie(res, result.refreshToken, result.expiresAt);
    sendSuccess(res, 201, 'Account created successfully.', {
      user: result.user,
      accessToken: result.accessToken,
      ...(shouldReturnRefreshTokenInBody(req) ? { refreshToken: result.refreshToken } : {}),
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });
  } catch (err) {
    next(err);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser({
      email: req.body.email,
      password: req.body.password,
      expectedRole: req.body.expectedRole,
      deviceInfo: req.body.deviceInfo || req.headers['user-agent']?.slice(0, 240),
    });

    setRefreshCookie(res, result.refreshToken, result.expiresAt);
    sendSuccess(res, 200, 'Signed in successfully.', {
      user: result.user,
      accessToken: result.accessToken,
      ...(shouldReturnRefreshTokenInBody(req) ? { refreshToken: result.refreshToken } : {}),
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (!rawToken || typeof rawToken !== 'string') {
      throw new AppError(401, 'Refresh token is required.');
    }

    const result = await rotateRefreshToken(rawToken, req.headers['user-agent']?.slice(0, 240));
    setRefreshCookie(res, result.refreshToken, result.expiresAt);

    sendSuccess(res, 200, 'Session refreshed successfully.', {
      user: result.user,
      accessToken: result.accessToken,
      ...(shouldReturnRefreshTokenInBody(req) ? { refreshToken: result.refreshToken } : {}),
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });
  } catch (err) {
    next(err);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    await revokeSession(typeof rawToken === 'string' ? rawToken : undefined);
    clearRefreshCookie(res);
    sendSuccess(res, 200, 'Signed out successfully.');
  } catch (err) {
    next(err);
  }
}

export async function meController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required.');
    }
    const user = await getCurrentUser(req.user.id);
    sendSuccess(res, 200, 'Current user retrieved.', { user });
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await requestPasswordReset(req.body.email);
    sendSuccess(res, 200, result.message, {
      emailDelivered: result.emailDelivered,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await resetPasswordWithToken(req.body.token, req.body.newPassword);
    clearRefreshCookie(res);
    sendSuccess(res, 200, 'Password reset successfully. Please sign in again.');
  } catch (err) {
    next(err);
  }
}
