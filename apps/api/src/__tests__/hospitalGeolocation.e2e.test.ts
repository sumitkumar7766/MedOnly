import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { HospitalModel } from '../models/Hospital.model';
import { UserModel } from '../models/User.model';
import { hashPassword } from '../utils/password';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await HospitalModel.syncIndexes();
  app = createApp();
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('MedOnly Geolocation, Map, Comparison & Admin Location Review E2E', () => {
  let adminToken = '';
  let hosp1Id = '';
  let hosp2Id = '';
  let draftHospId = '';

  it('validates GeoJSON coordinate bounds and rejects reversed/invalid coords', async () => {
    await expect(
      HospitalModel.create({
        name: 'Bad Coords Hospital',
        hospitalType: 'PRIVATE',
        address: 'Demo',
        city: 'Bhopal',
        state: 'Madhya Pradesh',
        location: { type: 'Point', coordinates: [200, 100] },
        provenance: {
          sourceName: 'Test',
          sourceType: 'DEMO_SEED',
          verificationStatus: 'DEMO_ILLUSTRATIVE',
          lastUpdatedAt: new Date().toISOString(),
        },
      }),
    ).rejects.toThrow(/Invalid geographic coordinates/);
  });

  it('seeds published Bhopal hospitals + unpublished draft + admin', async () => {
    const pw = await hashPassword('GeoAdmin!123');
    await UserModel.create({
      fullName: 'Geo Admin',
      email: 'geoadmin@test.com',
      passwordHash: pw,
      role: 'ADMIN',
      adminRole: 'SUPER_ADMIN',
      isActive: true,
    });
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'geoadmin@test.com', password: 'GeoAdmin!123' });
    adminToken = login.body.data.accessToken;

    const nowIso = new Date().toISOString();
    const h1 = await HospitalModel.create({
      name: 'MP Nagar Demo',
      hospitalType: 'PRIVATE',
      address: 'MP Nagar',
      locality: 'MP Nagar',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      specialties: ['Cardiology'],
      location: { type: 'Point', coordinates: [77.4344, 23.2313] },
      longitude: 77.4344,
      latitude: 23.2313,
      geolocationMetadata: { source: 'SYNTHETIC_DEMO', verified: false },
      publicationStatus: 'PUBLISHED',
      provenance: { sourceName: 'Demo', sourceType: 'DEMO_SEED', verificationStatus: 'DEMO_ILLUSTRATIVE', lastUpdatedAt: nowIso },
    });
    hosp1Id = h1._id.toString();

    const h2 = await HospitalModel.create({
      name: 'Kolar Road Demo',
      hospitalType: 'GOVERNMENT',
      address: 'Kolar Road',
      locality: 'Kolar Road',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      specialties: ['Orthopedics'],
      location: { type: 'Point', coordinates: [77.4191, 23.1758] },
      longitude: 77.4191,
      latitude: 23.1758,
      geolocationMetadata: { source: 'SYNTHETIC_DEMO', verified: false },
      publicationStatus: 'PUBLISHED',
      provenance: { sourceName: 'Demo', sourceType: 'DEMO_SEED', verificationStatus: 'DEMO_ILLUSTRATIVE', lastUpdatedAt: nowIso },
    });
    hosp2Id = h2._id.toString();

    const draft = await HospitalModel.create({
      name: 'Hidden Draft Hospital',
      hospitalType: 'PRIVATE',
      address: 'TT Nagar',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      location: { type: 'Point', coordinates: [77.4052, 23.2349] },
      longitude: 77.4052,
      latitude: 23.2349,
      publicationStatus: 'DRAFT',
      provenance: { sourceName: 'Self', sourceType: 'HOSPITAL_SUBMISSION', verificationStatus: 'UNVERIFIED', lastUpdatedAt: nowIso },
    });
    draftHospId = draft._id.toString();
  });

  it('serves /hospitals/map and /hospitals/nearby sorted by straight-line distance while hiding DRAFT hospitals', async () => {
    const mapRes = await request(app).get('/api/v1/hospitals/map?city=Bhopal&latitude=23.231&longitude=77.434');
    expect(mapRes.status).toBe(200);
    expect(mapRes.body.data.distanceType).toBe('STRAIGHT_LINE');
    expect(mapRes.body.data.items.length).toBe(2);
    expect(mapRes.body.data.items[0].id).toBe(hosp1Id);
    expect(mapRes.body.data.items.some((h: { id: string }) => h.id === draftHospId)).toBe(false);

    const nearby = await request(app).get('/api/v1/hospitals/nearby?latitude=23.231&longitude=77.434&radiusKm=2');
    expect(nearby.status).toBe(200);
    expect(nearby.body.data.items.length).toBe(1);
    expect(nearby.body.data.items[0].id).toBe(hosp1Id);

    const filtered = await request(app).get('/api/v1/hospitals/nearby?latitude=23.231&longitude=77.434&radiusKm=20&specialty=Orthopedics');
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.items.length).toBe(1);
    expect(filtered.body.data.items[0].id).toBe(hosp2Id);
  });

  it('returns transparent side-by-side hospital comparison via POST /hospitals/compare', async () => {
    const cmp = await request(app)
      .post('/api/v1/hospitals/compare')
      .send({ hospitalIds: [hosp1Id, hosp2Id], latitude: 23.231, longitude: 77.434 });
    expect(cmp.status).toBe(200);
    expect(cmp.body.data.items.length).toBe(2);
    expect(cmp.body.data.items[0].distanceKm).toBeDefined();
    expect(cmp.body.data.items[0].consultationFeeRange).toBeNull();
  });

  it('supports Admin location review, verification, and rejection', async () => {
    const review = await request(app)
      .get('/api/v1/admin/hospitals/location-review')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(review.status).toBe(200);
    expect(review.body.data.stats.total).toBe(3);
    expect(review.body.data.stats.syntheticDemoLocations).toBe(2);

    const verify = await request(app)
      .patch(`/api/v1/admin/hospitals/${hosp1Id}/location/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ latitude: 23.2315, longitude: 77.4345 });
    expect(verify.status).toBe(200);
    expect(verify.body.data.hospital.geolocationMetadata.verified).toBe(true);
    expect(verify.body.data.hospital.geolocationMetadata.source).toBe('ADMIN_VERIFIED');

    const reject = await request(app)
      .patch(`/api/v1/admin/hospitals/${hosp2Id}/location/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Pin appears offset from main gate' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.hospital.geolocationMetadata.verified).toBe(false);
  });
});
