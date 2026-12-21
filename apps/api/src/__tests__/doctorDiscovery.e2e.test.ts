import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { HospitalModel } from '../models/Hospital.model';
import { DoctorModel } from '../models/Doctor.model';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

const prov = {
  sourceName: 'DEMO_DISCOVERY_TEST',
  sourceType: 'DEMO_SEED',
  verificationStatus: 'DEMO_ILLUSTRATIVE' as const,
  lastUpdatedAt: new Date().toISOString(),
};

let hMpNagarId = '';
let hNoCoordsId = '';
let orthoDocId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  app = createApp();

  const hMpNagar = await HospitalModel.create({
    name: 'MP Nagar Ortho & Diagnostic Centre',
    hospitalType: 'PRIVATE',
    address: 'Zone 1, MP Nagar',
    locality: 'MP Nagar',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    country: 'India',
    pincode: '462011',
    location: { type: 'Point', coordinates: [77.434, 23.233] },
    latitude: 23.233,
    longitude: 77.434,
    specialties: ['Orthopedics', 'Cardiology'],
    facilities: ['Diagnostic Services', 'MRI', 'X-Ray', '24x7 Emergency'],
    emergencyAvailable: true,
    provenance: prov,
  });
  hMpNagarId = hMpNagar._id.toString();

  await HospitalModel.create({
    name: 'Far Away Indore Clinic',
    hospitalType: 'CLINIC',
    address: 'MG Road',
    locality: 'Vijay Nagar',
    city: 'Indore',
    state: 'Madhya Pradesh',
    country: 'India',
    pincode: '452010',
    location: { type: 'Point', coordinates: [75.8577, 22.7196] },
    latitude: 22.7196,
    longitude: 75.8577,
    specialties: ['Dermatology'],
    facilities: ['OPD'],
    emergencyAvailable: false,
    provenance: prov,
  });

  const hNoCoords = await HospitalModel.create({
    name: 'No Coords Bhopal Clinic',
    hospitalType: 'CLINIC',
    address: 'Kolar Road',
    locality: 'Kolar Road',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    country: 'India',
    pincode: '462042',
    specialties: ['Orthopedics'],
    facilities: ['Physiotherapy'],
    emergencyAvailable: false,
    provenance: prov,
  });
  hNoCoordsId = hNoCoords._id.toString();

  const ortho = await DoctorModel.create({
    fullName: 'Dr. Demo Ortho Specialist',
    specialty: 'Orthopedics',
    qualifications: ['MBBS', 'MS Ortho'],
    experienceYears: 11,
    hospitalIds: [hMpNagar._id],
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    consultationFee: 600,
    provenance: prov,
  });
  orthoDocId = ortho._id.toString();

  await DoctorModel.create({
    fullName: 'Dr. Demo Indore Derm',
    specialty: 'Dermatology',
    qualifications: ['MBBS', 'MD Derm'],
    experienceYears: 7,
    hospitalIds: [],
    city: 'Indore',
    state: 'Madhya Pradesh',
    consultationFee: 500,
    provenance: prov,
  });

  await DoctorModel.create({
    fullName: 'Dr. Demo NoCoords Ortho',
    specialty: 'Orthopedics',
    qualifications: ['MBBS'],
    hospitalIds: [hNoCoords._id],
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    provenance: prov,
  });
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Preference-Based Doctor Discovery API E2E', () => {
  it('returns discovery options (cities, localities, services, specialities)', async () => {
    const res = await request(app).get('/api/v1/doctors/discovery/options');
    expect(res.status).toBe(200);
    expect(res.body.data.cities).toContain('Bhopal');
    expect(res.body.data.localities).toContain('MP Nagar');
    expect(res.body.data.specialities).toContain('Orthopedics');
    expect(res.body.data.services).toContain('Diagnostic Services');
    expect(res.body.data.distancePresetsKm).toEqual([2, 5, 10, 20, 50]);
  });

  it('LOCATION: matches Bhopal / MP Nagar strictly without returning Indore doctors', async () => {
    const res = await request(app).post('/api/v1/doctors/discovery/search').send({
      preference: 'LOCATION',
      filters: { city: 'Bhopal', locality: 'MP Nagar', pincode: '462011' },
    });
    expect(res.status).toBe(200);
    expect(res.body.data.hospitals.map((h: { id: string }) => h.id)).toEqual([hMpNagarId]);
    expect(res.body.data.doctors.map((d: { id: string }) => d.id)).toEqual([orthoDocId]);
  });

  it('DISTANCE: returns nearby hospitals/doctors by coordinates and excludes missing-coordinate facilities', async () => {
    const res = await request(app).post('/api/v1/doctors/discovery/search').send({
      preference: 'DISTANCE',
      filters: { latitude: 23.234, longitude: 77.435, radiusKm: 5 },
    });
    expect(res.status).toBe(200);
    expect(res.body.data.hospitals.map((h: { id: string }) => h.id)).toEqual([hMpNagarId]);
    expect(res.body.data.counts.excludedForMissingCoordinates).toBe(1);
    expect(res.body.data.doctors[0].distanceKm).toBeGreaterThanOrEqual(0);
    expect(res.body.data.doctors[0].distanceKm).toBeLessThanOrEqual(5);
  });

  it('DISTANCE: rejects invalid coordinates and supports manual city fallback when GPS denied', async () => {
    const bad = await request(app).post('/api/v1/doctors/discovery/search').send({
      preference: 'DISTANCE',
      filters: { latitude: 999, longitude: 77.4, radiusKm: 5 },
    });
    expect(bad.status).toBe(400);

    const fallback = await request(app).post('/api/v1/doctors/discovery/search').send({
      preference: 'DISTANCE',
      filters: { city: 'Bhopal', radiusKm: 5 },
    });
    expect(fallback.status).toBe(200);
    expect(fallback.body.data.referenceLocation).toBeNull();
    expect(fallback.body.data.message).toMatch(/without distance claims/i);
  });

  it('SERVICES: matches multiple verified services and affiliated doctors only', async () => {
    const res = await request(app).post('/api/v1/doctors/discovery/search').send({
      preference: 'SERVICES',
      filters: { services: ['Diagnostic Services', 'Emergency Care'], city: 'Bhopal' },
    });
    expect(res.status).toBe(200);
    expect(res.body.data.hospitals.map((h: { id: string }) => h.id)).toEqual([hMpNagarId]);
    expect(res.body.data.doctors.map((d: { id: string }) => d.id)).toEqual([orthoDocId]);

    const none = await request(app).post('/api/v1/doctors/discovery/search').send({
      preference: 'SERVICES',
      filters: { services: ['Dental Care'], city: 'Bhopal' },
    });
    expect(none.status).toBe(200);
    expect(none.body.data.counts.hospitals).toBe(0);
    expect(none.body.data.counts.doctors).toBe(0);
  });

  it('SPECIALITY: matches verified speciality doctors and affiliated hospitals, preserving existing /doctors routes', async () => {
    const res = await request(app).post('/api/v1/doctors/discovery/search').send({
      preference: 'SPECIALITY',
      filters: { speciality: 'Orthopedics' },
    });
    expect(res.status).toBe(200);
    expect(res.body.data.counts.doctors).toBe(2);
    const hIds = res.body.data.hospitals.map((h: { id: string }) => h.id);
    expect(hIds).toContain(hMpNagarId);
    expect(hIds).toContain(hNoCoordsId);
    const noCoordsH = res.body.data.hospitals.find((h: { id: string }) => h.id === hNoCoordsId);
    expect(noCoordsH.hasValidCoordinates).toBe(false);

    // Existing endpoints still work cleanly
    const legacy = await request(app).get('/api/v1/doctors?city=Bhopal');
    expect(legacy.status).toBe(200);
    expect(legacy.body.data.items.length).toBe(2);

    const detail = await request(app).get(`/api/v1/doctors/${orthoDocId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.doctor.id).toBe(orthoDocId);

    const badId = await request(app).get('/api/v1/doctors/invalid-id');
    expect(badId.status).toBe(400);
  });
});
