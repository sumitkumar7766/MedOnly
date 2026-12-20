import mongoose from 'mongoose';
import { env } from './environment';
import { logger } from '../utils/logger';

let isListenersAttached = false;

function attachConnectionListeners(): void {
  if (isListenersAttached) return;
  isListenersAttached = true;

  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connection established', { dbName: mongoose.connection.name });
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error', { message: err.message });
  });
}

export async function connectDatabase(uriOverride?: string): Promise<void> {
  attachConnectionListeners();
  const uri = uriOverride || env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }

  await mongoose.connect(uri, {
    dbName: uriOverride ? undefined : env.MONGODB_DB_NAME,
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 20,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus(): {
  connected: boolean;
  readyState: number;
  stateLabel: string;
} {
  const states: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return {
    connected: readyState === 1,
    readyState,
    stateLabel: states[readyState] ?? 'unknown',
  };
}
