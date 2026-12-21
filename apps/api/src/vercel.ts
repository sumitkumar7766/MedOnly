import type { Request, Response } from 'express';
import { createApp } from './app';
import { connectDatabase } from './config/database';
import { logger } from './utils/logger';

const app = createApp();

export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    await connectDatabase();
  } catch (err) {
    logger.error('MongoDB connection failed in serverless handler', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(503).json({
      success: false,
      message: 'Database service temporarily unavailable.',
    });
    return;
  }

  app(req, res);
}
