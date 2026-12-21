import mongoose from 'mongoose';
import { env } from './environment';
import { logger } from '../utils/logger';

let isListenersAttached = false;
let memoryServer: { getUri(): string; stop(): Promise<boolean> } | null = null;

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

  try {
    await mongoose.connect(uri, {
      dbName: uriOverride ? undefined : env.MONGODB_DB_NAME,
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 20,
    });
    return;
  } catch (err) {
    const isLocalRefused =
      env.isDev &&
      !uriOverride &&
      /127\.0\.0\.1:27017|localhost:27017/i.test(uri) &&
      err instanceof Error &&
      /ECONNREFUSED|Server selection timed out/i.test(err.message);

    if (!isLocalRefused) {
      throw err;
    }

    logger.warn(
      'Local MongoDB is not running on 127.0.0.1:27017 — starting embedded in-memory MongoDB for dev. Set MONGODB_URI to a MongoDB Atlas URI for persistent storage.',
    );
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    memoryServer = mongod;
    await mongoose.connect(mongod.getUri(), {
      dbName: env.MONGODB_DB_NAME,
      maxPoolSize: 20,
    });

    // Auto-seed clearly labeled DEMO_ILLUSTRATIVE catalog data for dev convenience
    try {
      const { seedDemoCatalog } = await import('../scripts/seedCatalog');
      await seedDemoCatalog();
      logger.info('Seeded illustrative demo catalog into in-memory MongoDB.');
    } catch (seedErr) {
      logger.warn('Auto-seed skipped due to error', {
        error: seedErr instanceof Error ? seedErr.message : String(seedErr),
      });
    }
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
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
