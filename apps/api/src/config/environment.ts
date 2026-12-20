import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5001),
  API_PREFIX: z.string().default('/api/v1'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:8081,http://localhost:19006'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/medonly_dev'),
  MONGODB_DB_NAME: z.string().default('medonly_dev'),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .transform((v) => v === 'true')
    .optional(),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  CSRF_COOKIE_NAME: z.string().default('medonly_csrf'),
  ADMIN_SEED_NAME: z.string().optional(),
  ADMIN_SEED_EMAIL: z.string().optional(),
  ADMIN_SEED_PASSWORD: z.string().optional(),
  ADMIN_SEED_PHONE: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('no-reply@medonly.example'),
  AI_SERVICE_URL: z.string().default('http://127.0.0.1:8000'),
  AI_SERVICE_INTERNAL_SECRET: z.string().optional(),
  AI_SERVICE_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  BILL_STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  BILL_STORAGE_LOCAL_DIR: z.string().default('./storage/private-bills'),
  BILL_MAX_FILE_SIZE_MB: z.coerce.number().positive().max(25).default(10),
  BILL_MAX_PAGES: z.coerce.number().int().positive().max(50).default(20),
  BILL_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  OBJECT_STORAGE_BUCKET: z.string().optional(),
  OBJECT_STORAGE_REGION: z.string().default('ap-south-1'),
  HOSPITAL_DATA_PROVIDER: z.enum(['manual', 'overpass']).default('manual'),
  OVERPASS_API_URL: z.string().default('https://overpass-api.de/api/interpreter'),
  PHARMACY_DATA_PROVIDER: z.enum(['none', 'custom']).default('none'),
  PHARMACY_API_BASE_URL: z.string().optional(),
  PHARMACY_API_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Invalid environment configuration: ${parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join(', ')}`,
  );
}

const raw = parsed.data;

const isProd = raw.NODE_ENV === 'production';

if (isProd) {
  const missing: string[] = [];
  if (!raw.JWT_ACCESS_SECRET || raw.JWT_ACCESS_SECRET.length < 32) {
    missing.push('JWT_ACCESS_SECRET (>=32 chars)');
  }
  if (!raw.JWT_REFRESH_SECRET || raw.JWT_REFRESH_SECRET.length < 32) {
    missing.push('JWT_REFRESH_SECRET (>=32 chars)');
  }
  if (!raw.AI_SERVICE_INTERNAL_SECRET || raw.AI_SERVICE_INTERNAL_SECRET.length < 24) {
    missing.push('AI_SERVICE_INTERNAL_SECRET (>=24 chars)');
  }
  if (!process.env.MONGODB_URI) {
    missing.push('MONGODB_URI');
  }
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }
}

export const env = {
  ...raw,
  isProd,
  isTest: raw.NODE_ENV === 'test',
  isDev: raw.NODE_ENV === 'development',
  corsOrigins: raw.CORS_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  jwtAccessSecret:
    raw.JWT_ACCESS_SECRET && raw.JWT_ACCESS_SECRET.length >= 16
      ? raw.JWT_ACCESS_SECRET
      : 'dev-only-insecure-access-secret-change-in-env-32chars',
  jwtRefreshSecret:
    raw.JWT_REFRESH_SECRET && raw.JWT_REFRESH_SECRET.length >= 16
      ? raw.JWT_REFRESH_SECRET
      : 'dev-only-insecure-refresh-secret-change-in-env-32chars',
  aiServiceInternalSecret:
    raw.AI_SERVICE_INTERNAL_SECRET || 'dev-only-ai-internal-secret-change-in-env',
  cookieSecure: raw.COOKIE_SECURE ?? isProd,
  emailConfigured: Boolean(raw.SMTP_HOST && raw.SMTP_USER && raw.SMTP_PASS),
  billStorageLocalAbsDir: path.resolve(process.cwd(), raw.BILL_STORAGE_LOCAL_DIR),
  billMaxFileSizeBytes: Math.floor(raw.BILL_MAX_FILE_SIZE_MB * 1024 * 1024),
};
