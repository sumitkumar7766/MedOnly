import express, { type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/environment';
import { getDatabaseStatus } from './config/database';
import { generalLimiter } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/user.routes';
import { notificationsRouter } from './modules/notifications/notification.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { hospitalsRouter } from './modules/hospitals/hospital.routes';
import {
  hospitalPortalRouter,
  hospitalRegistrationRouter,
} from './modules/hospitalPortal/hospitalPortal.routes';
import { doctorsRouter } from './modules/doctors/doctor.routes';
import { savedItemsRouter } from './modules/saved/saved.routes';
import { costsRouter } from './modules/costs/cost.routes';
import { healthcareCostRouter } from './modules/costs/healthcareCost.routes';
import { budgetsRouter } from './modules/budgets/budget.routes';
import { billsRouter } from './modules/bills/bill.routes';
import { medicalReportsRouter } from './modules/reports/medicalReport.routes';
import { medicinesRouter, savedMedicinesRouter } from './modules/medicines/medicine.routes';
import { adminRouter } from './modules/admin/admin.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (env.corsOrigins.includes(normalized) || env.isDev) {
          return callback(null, true);
        }
        return callback(new Error('Origin not permitted by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Type'],
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use((_req, res, next) => {
    const origJson = res.json.bind(res);
    res.json = (body: unknown) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return origJson(body);
    };
    next();
  });
  app.use(generalLimiter);

  const healthHandler = (_req: Request, res: Response) => {
    const db = getDatabaseStatus();
    const llm = env.llm;
    res.status(200).json({
      success: true,
      message: 'MedOnly unified API is running',
      service: 'backend',
      database: db,
      ai: {
        provider: llm.provider,
        configured: llm.configured,
        model: llm.configured ? llm.model : null,
        streamingSupported: llm.streamingSupported,
        embedded: true,
      },
      ocr: {
        provider: env.OCR_PROVIDER,
        configured: env.ocrConfigured,
      },
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/health', (_req: Request, res: Response) => {
    const db = getDatabaseStatus();
    res.status(200).json({
      success: true,
      service: 'MedOnly API',
      environment: env.NODE_ENV,
      database: { connected: db.connected, stateLabel: db.stateLabel },
      ai: {
        provider: env.llm.provider,
        configured: env.llm.configured,
      },
    });
  });
  app.get(`${env.API_PREFIX}/health`, healthHandler);

  app.use(`${env.API_PREFIX}/auth`, authRouter);
  app.use(`${env.API_PREFIX}/users`, usersRouter);
  app.use(`${env.API_PREFIX}/notifications`, notificationsRouter);
  app.use(`${env.API_PREFIX}/ai`, aiRouter);
  app.use(`${env.API_PREFIX}/hospitals`, hospitalRegistrationRouter);
  app.use(`${env.API_PREFIX}/hospitals`, hospitalsRouter);
  app.use(`${env.API_PREFIX}/hospital`, hospitalPortalRouter);
  app.use(`${env.API_PREFIX}/doctors`, doctorsRouter);
  app.use(`${env.API_PREFIX}/users/me/saved-items`, savedItemsRouter);
  app.use(`${env.API_PREFIX}`, costsRouter);
  app.use(`${env.API_PREFIX}/healthcare-cost`, healthcareCostRouter);
  app.use(`${env.API_PREFIX}/budgets`, budgetsRouter);
  app.use(`${env.API_PREFIX}/bills`, billsRouter);
  app.use(`${env.API_PREFIX}/medical-reports`, medicalReportsRouter);
  app.use(`${env.API_PREFIX}/medicines`, medicinesRouter);
  app.use(`${env.API_PREFIX}/patient/saved-medicines`, savedMedicinesRouter);
  app.use(`${env.API_PREFIX}/admin`, adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
