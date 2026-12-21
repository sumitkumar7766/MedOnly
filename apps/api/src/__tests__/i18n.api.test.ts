import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  app = createApp();
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('MedOnly i18n Language Preference API', () => {
  it('supports persisting all 5 languages (en, hi, bn, mr, ta) and rejects invalid codes', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'I18n Patient',
        email: 'i18n@example.com',
        password: 'StrongPassword123',
      });
    expect(reg.status).toBe(201);
    const token = reg.body.data.accessToken as string;

    for (const lang of ['en', 'hi', 'bn', 'mr', 'ta']) {
      const res = await request(app)
        .patch('/api/v1/users/preferences/language')
        .set('Authorization', `Bearer ${token}`)
        .send({ language: lang });
      expect(res.status).toBe(200);
      expect(res.body.data.preferredLanguage).toBe(lang);
    }

    const bad = await request(app)
      .patch('/api/v1/users/preferences/language')
      .set('Authorization', `Bearer ${token}`)
      .send({ language: 'fr' });
    expect(bad.status).toBe(400);

    const noAuth = await request(app)
      .patch('/api/v1/users/preferences/language')
      .send({ language: 'hi' });
    expect(noAuth.status).toBe(401);
  });
});
