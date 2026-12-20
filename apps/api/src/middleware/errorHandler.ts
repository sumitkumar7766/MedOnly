import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError, sendError } from '../utils/apiResponse';
import { logger } from '../utils/logger';
import { env } from '../config/environment';

export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message, err.errors);
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      sendError(res, 400, `Uploaded file exceeds maximum allowed size (${env.BILL_MAX_FILE_SIZE_MB} MB).`);
      return;
    }
    sendError(res, 400, 'File upload error.');
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    sendError(res, 400, 'Invalid resource identifier format.');
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    sendError(res, 400, 'Validation failed.', errors);
    return;
  }

  const mongoErr = err as { code?: number };
  if (mongoErr?.code === 11000) {
    sendError(res, 409, 'A record with this unique value already exists.');
    return;
  }

  logger.error('Unhandled server error', {
    method: req.method,
    path: req.originalUrl,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    errorMessage: env.isProd ? 'redacted' : err instanceof Error ? err.message : String(err),
  });

  sendError(
    res,
    500,
    env.isProd
      ? 'An unexpected error occurred. Please try again later.'
      : err instanceof Error
        ? err.message
        : 'Internal server error',
  );
}
