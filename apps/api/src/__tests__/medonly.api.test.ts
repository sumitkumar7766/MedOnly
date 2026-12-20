import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { UserModel } from '../models/User.model';
import { hashPassword } from '../utils/password';
import { HospitalModel } from '../models/Hospital.model';
import { TreatmentModel } from '../models/Treatment.model';
import { TreatmentCostRecordModel } from '../models/TreatmentCostRecord.model';
import { MedicineProductModel } from '../models/Medicine.model';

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

describe('MedOnly API End-to-End Tests', () => {
  let patientToken = '';
  let refreshToken = '';
  let adminToken = '';
  let hospitalAId = '';
  let hospitalBId = '';
  let treatmentId = '';
  let budgetId = '';
  let billId = '';

  it('returns healthy status from /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database.connected).toBe(true);
  });

  it('registers a patient and enforces PATIENT role even if ADMIN is sent', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Type', 'mobile')
      .send({
        fullName: 'Test Patient',
        email: 'patient@example.com',
        phone: '9876543210',
        password: 'StrongPassword123',
        role: 'ADMIN',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('PATIENT');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    patientToken = res.body.data.accessToken;
    refreshToken = res.body.data.refreshToken;
  });

  it('rejects duplicate email and weak passwords', async () => {
    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Dup',
      email: 'patient@example.com',
      password: 'StrongPassword123',
    });
    expect(dup.status).toBe(409);

    const weak = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Weak',
      email: 'weak@example.com',
      password: '123',
    });
    expect(weak.status).toBe(400);
  });

  it('rotates refresh token and rejects replay of revoked token', async () => {
    const oldToken = refreshToken;
    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Type', 'mobile')
      .send({ refreshToken: oldToken });
    expect(rotated.status).toBe(200);
    refreshToken = rotated.body.data.refreshToken;
    patientToken = rotated.body.data.accessToken;

    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldToken });
    expect(replay.status).toBe(401);
  });

  it('rejects unauthorized profile role tampering and returns /auth/me', async () => {
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('patient@example.com');

    const tamper = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ role: 'ADMIN' });
    expect(tamper.status).toBe(400);
  });

  it('blocks patient from admin endpoints and allows provisioned ADMIN', async () => {
    const denied = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(denied.status).toBe(403);

    await UserModel.create({
      fullName: 'Test Admin',
      email: 'admin@example.com',
      passwordHash: await hashPassword('AdminStrong123'),
      role: 'ADMIN',
      isActive: true,
    });

    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminStrong123',
      expectedRole: 'ADMIN',
    });
    expect(login.status).toBe(200);
    adminToken = login.body.data.accessToken;

    const allowed = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.totalPatients).toBe(1);
    expect(allowed.body.data.totalAdmins).toBe(1);
  });

  it('supports hospital discovery, cost estimation, and comparability checks', async () => {
    const now = new Date().toISOString();
    const prov = { sourceName: 'Test', sourceType: 'TEST', verificationStatus: 'DEMO_ILLUSTRATIVE', lastUpdatedAt: now };
    const hA = await HospitalModel.create({
      name: 'Alpha Hospital',
      hospitalType: 'PRIVATE',
      address: 'Road 1',
      city: 'Indore',
      state: 'MP',
      location: { type: 'Point', coordinates: [75.89, 22.75] },
      specialties: ['Ophthalmology'],
      provenance: prov,
    });
    const hB = await HospitalModel.create({
      name: 'Beta Hospital',
      hospitalType: 'TRUST_CHARITABLE',
      address: 'Road 2',
      city: 'Indore',
      state: 'MP',
      location: { type: 'Point', coordinates: [75.86, 22.72] },
      specialties: ['Ophthalmology'],
      provenance: prov,
    });
    hospitalAId = hA._id.toString();
    hospitalBId = hB._id.toString();

    const tr = await TreatmentModel.create({
      code: 'TEST-CAT',
      name: 'Cataract Test',
      category: 'Ophthalmology',
      specialty: 'Ophthalmology',
      description: 'Test procedure',
    });
    treatmentId = tr._id.toString();

    await TreatmentCostRecordModel.create({
      hospitalId: hA._id,
      treatmentId: tr._id,
      city: 'Indore',
      state: 'MP',
      roomCategory: 'PRIVATE_ROOM',
      minimumCost: 30000,
      maximumCost: 45000,
      pricingType: 'DEMO_ILLUSTRATIVE',
      provenance: prov,
    });

    const est = await request(app).post('/api/v1/cost-estimator/estimate').send({
      treatmentId,
      city: 'Indore',
      hospitalId: hospitalAId,
      roomCategory: 'PRIVATE_ROOM',
    });
    expect(est.status).toBe(200);
    expect(est.body.data.available).toBe(true);
    expect(est.body.data.minimumCost).toBe(30000);

    const missing = await request(app).post('/api/v1/cost-estimator/estimate').send({
      treatmentId,
      city: 'Jaipur',
      roomCategory: 'ICU',
    });
    expect(missing.status).toBe(200);
    expect(missing.body.data.available).toBe(false);

    const comp = await request(app).post('/api/v1/cost-estimator/compare').send({
      treatmentId,
      city: 'Indore',
      roomCategory: 'PRIVATE_ROOM',
      hospitalIds: [hospitalAId, hospitalBId],
    });
    expect(comp.status).toBe(200);
    expect(comp.body.data.allRecordsComparable).toBe(false);
  });

  it('supports private budgets and enforces ownership', async () => {
    const create = await request(app)
      .post('/api/v1/budgets')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ budgetName: 'Care Budget', plannedAmount: 20000 });
    expect(create.status).toBe(201);
    budgetId = create.body.data.id;

    const addExp = await request(app)
      .post(`/api/v1/budgets/${budgetId}/expenses`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ category: 'DIAGNOSTICS', title: 'CBC', plannedAmount: 500, actualAmount: 450, status: 'PAID' });
    expect(addExp.status).toBe(201);
    expect(addExp.body.data.remainingBudget).toBe(19550);

    const otherAccess = await request(app)
      .get(`/api/v1/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(otherAccess.status).toBe(404);
  });

  it('validates bill file signatures, analyzes duplicates/math, and rejects invalid uploads', async () => {
    const fakeUpload = await request(app)
      .post('/api/v1/bills/upload')
      .set('Authorization', `Bearer ${patientToken}`)
      .attach('file', Buffer.from('not-a-real-pdf-script'), {
        filename: 'evil.pdf',
        contentType: 'application/pdf',
      });
    expect(fakeUpload.status).toBe(400);

    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF');
    const okUpload = await request(app)
      .post('/api/v1/bills/upload')
      .set('Authorization', `Bearer ${patientToken}`)
      .attach('file', validPdf, { filename: 'sample.pdf', contentType: 'application/pdf' });
    expect(okUpload.status).toBe(201);
    billId = okUpload.body.data.id;

    await request(app)
      .patch(`/api/v1/bills/${billId}/details`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ hospitalName: 'Test Clinic', printedSubtotal: 1000, printedTotal: 1500 });

    await request(app)
      .post(`/api/v1/bills/${billId}/items`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ originalDescription: 'CBC Blood Test', quantity: 1, unitPrice: 500, totalAmount: 500 });
    await request(app)
      .post(`/api/v1/bills/${billId}/items`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ originalDescription: 'CBC Blood Test', quantity: 1, unitPrice: 500, totalAmount: 500 });

    const analysis = await request(app)
      .post(`/api/v1/bills/${billId}/analyze`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(analysis.status).toBe(200);
    expect(analysis.body.data.arithmeticValidation.status).toBe('DISCREPANCY');
    const types = analysis.body.data.findings.map((f: { findingType: string }) => f.findingType);
    expect(types).toContain('POSSIBLE_DUPLICATE');

    const pdf = await request(app)
      .get(`/api/v1/bills/${billId}/report`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');

    await request(app)
      .delete(`/api/v1/bills/${billId}`)
      .set('Authorization', `Bearer ${patientToken}`);
  });

  it('enforces strict medicine equivalence matching', async () => {
    const prov = { sourceName: 'Test', sourceType: 'TEST', verificationStatus: 'DEMO_ILLUSTRATIVE', lastUpdatedAt: new Date().toISOString() };
    const brand = await MedicineProductModel.create({
      medicineId: 'PARA-500',
      brandName: 'BrandA 500',
      genericName: 'Paracetamol',
      activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'IMMEDIATE',
      packSize: 10,
      packUnit: 'tablet',
      manufacturer: 'PharmaA',
      price: 20,
      provenance: prov,
    });
    await MedicineProductModel.create({
      medicineId: 'PARA-500',
      brandName: 'GenericB 500',
      genericName: 'Paracetamol',
      activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'IMMEDIATE',
      packSize: 10,
      packUnit: 'tablet',
      manufacturer: 'PharmaB',
      price: 10,
      provenance: prov,
    });
    await MedicineProductModel.create({
      medicineId: 'PARA-500',
      brandName: 'ExtendedReleaseMismatch 500',
      genericName: 'Paracetamol',
      activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'EXTENDED',
      packSize: 10,
      packUnit: 'tablet',
      manufacturer: 'PharmaC',
      price: 8,
      provenance: prov,
    });

    const res = await request(app)
      .post('/api/v1/medicines/compare')
      .send({ productId: brand._id.toString() });
    expect(res.status).toBe(200);
    expect(res.body.data.alternatives).toHaveLength(1);
    expect(res.body.data.alternatives[0].product.brandName).toBe('GenericB 500');
    expect(res.body.data.incompatibilityReasons.length).toBeGreaterThan(0);
  });

  it('triggers emergency AI safety notice deterministically even without AI service running', async () => {
    const res = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ message: 'I have severe chest pain right now' });
    expect(res.status).toBe(200);
    expect(res.body.data.safetyMetadata.level).toBe('EMERGENCY');
    expect(res.body.data.answer).toContain('108');
  });
});
