import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { HospitalModel } from '../models/Hospital.model';
import { TreatmentModel } from '../models/Treatment.model';
import { TreatmentCostRecordModel } from '../models/TreatmentCostRecord.model';
import { calculateCustomTotals } from '../modules/costs/healthcareCostEstimatorService';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let userAToken = '';
let userBToken = '';
let treatmentId = '';
let hospitalId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  app = createApp();

  const regA = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({
      fullName: 'Cost Patient A',
      email: 'costa@example.com',
      phone: '9876543221',
      password: 'StrongPassword123',
    });
  userAToken = regA.body.data.accessToken;

  const regB = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({
      fullName: 'Cost Patient B',
      email: 'costb@example.com',
      phone: '9876543222',
      password: 'StrongPassword123',
    });
  userBToken = regB.body.data.accessToken;

  const prov = {
    sourceName: 'DEMO_TEST_BHOPAL',
    sourceType: 'DEMO_SEED',
    verificationStatus: 'DEMO_ILLUSTRATIVE' as const,
    lastUpdatedAt: new Date().toISOString(),
  };

  const hospital = await HospitalModel.create({
    name: 'Test Bhopal Private Hospital',
    hospitalType: 'PRIVATE',
    address: 'MP Nagar',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    location: { type: 'Point', coordinates: [77.434, 23.233] },
    specialties: ['Orthopedics'],
    provenance: prov,
  });
  hospitalId = hospital._id.toString();

  const tr = await TreatmentModel.create({
    code: 'DEMO-KNEE-REP',
    name: 'Knee Replacement',
    category: 'Orthopedics',
    specialty: 'Orthopedics',
    description: 'Knee replacement surgery (test record)',
  });
  treatmentId = tr._id.toString();

  await TreatmentCostRecordModel.create({
    hospitalId: hospital._id,
    treatmentId: tr._id,
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    roomCategory: 'PRIVATE_ROOM',
    minimumCost: 150000,
    maximumCost: 220000,
    pricingType: 'DEMO_ILLUSTRATIVE',
    costComponents: [
      { name: 'PROCEDURE', label: 'Surgery & Implant', minimumAmount: 100000, maximumAmount: 150000, quantity: 1, mandatory: true },
      { name: 'ROOM', label: 'Private Room', minimumAmount: 25000, maximumAmount: 35000, quantity: 1, mandatory: true },
    ],
    excludedComponents: ['Extended physiotherapy'],
    provenance: prov,
  });
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Healthcare Cost Estimator Engine & API E2E', () => {
  it('calculates custom totals deterministically and rejects invalid monetary inputs', () => {
    const res = calculateCustomTotals({
      items: [
        { name: 'Consultation', category: 'CONSULTATION', quantity: 1, unitPrice: 800 },
        { name: 'Diagnostics', category: 'DIAGNOSTICS', quantity: 2, unitPrice: 1000 },
        { name: 'Medicines', category: 'MEDICINES', quantity: 1, unitPrice: 1500 },
        { name: 'Procedure', category: 'SURGERY_PROCEDURES', quantity: 1, unitPrice: 10000 },
        { name: 'Other', category: 'OTHER', quantity: 1, unitPrice: 700 },
      ],
      discount: 500,
      confirmedInsuranceCoverage: 4000,
    });
    expect(res.subtotal).toBe(15000);
    expect(res.discount).toBe(500);
    expect(res.netEstimatedCost).toBe(14500);
    expect(res.confirmedInsuranceCoverage).toBe(4000);
    expect(res.outOfPocketEstimate).toBe(10500);

    expect(() =>
      calculateCustomTotals({
        items: [{ name: 'Bad', category: 'OTHER', quantity: 1, unitPrice: -100 }],
      }),
    ).toThrow();
    expect(() =>
      calculateCustomTotals({
        items: [{ name: 'Low', category: 'OTHER', quantity: 1, unitPrice: 100 }],
        discount: 200,
      }),
    ).toThrow();
  });

  it('returns structured healthcare cost categories and pricing records', async () => {
    const cats = await request(app).get('/api/v1/healthcare-cost/categories');
    expect(cats.status).toBe(200);
    expect(cats.body.data.items.length).toBeGreaterThanOrEqual(11);

    const pricing = await request(app).get('/api/v1/healthcare-cost/pricing?city=Bhopal');
    expect(pricing.status).toBe(200);
    expect(pricing.body.data.items.length).toBeGreaterThanOrEqual(1);
  });

  it('returns Quick Estimate from DB and honest missing-data response for unknown cities', async () => {
    const ok = await request(app).post('/api/v1/healthcare-cost/estimate').send({
      treatmentId,
      city: 'Bhopal',
      hospitalType: 'PRIVATE',
      roomCategory: 'PRIVATE_ROOM',
      duration: 4,
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.available).toBe(true);
    expect(ok.body.data.minimumCost).toBe(150000);
    expect(ok.body.data.maximumCost).toBe(220000);
    expect(ok.body.data.midpointCost).toBe(185000);
    expect(ok.body.data.estimateStatus).toBe('ILLUSTRATIVE_DEMO_ESTIMATE');

    const missing = await request(app).post('/api/v1/healthcare-cost/estimate').send({
      treatmentId,
      city: 'Jaipur',
      hospitalType: 'PRIVATE',
      roomCategory: 'PRIVATE_ROOM',
    });
    expect(missing.status).toBe(200);
    expect(missing.body.data.available).toBe(false);
    expect(missing.body.data.estimateStatus).toBe('INSUFFICIENT_PRICING_DATA');
  });

  it('supports saving, editing, isolating ownership, PDF export, and deletion of custom estimates', async () => {
    const unauth = await request(app).get('/api/v1/healthcare-cost/estimates/my');
    expect(unauth.status).toBe(401);

    const saved = await request(app)
      .post('/api/v1/healthcare-cost/estimate/custom')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        serviceName: 'Dental Root Canal',
        category: 'DENTAL',
        city: 'Bhopal',
        hospitalId,
        hospitalType: 'PRIVATE',
        roomCategory: 'NOT_APPLICABLE',
        items: [
          { name: 'Consultation', category: 'CONSULTATION', quantity: 1, unit: 'visit', unitPrice: 500 },
          { name: 'Root Canal', category: 'DENTAL', quantity: 1, unit: 'tooth', unitPrice: 4500 },
        ],
        discount: 200,
        confirmedInsuranceCoverage: 1000,
        save: true,
      });
    expect(saved.status).toBe(201);
    const estId = saved.body.data.estimate.id;
    expect(saved.body.data.estimate.subtotal).toBe(5000);
    expect(saved.body.data.estimate.netEstimatedCost).toBe(4800);
    expect(saved.body.data.estimate.outOfPocketEstimate).toBe(3800);

    // Ownership isolation: User B cannot read/update/delete User A's estimate
    const otherRead = await request(app)
      .get(`/api/v1/healthcare-cost/estimate/${estId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(otherRead.status).toBe(404);

    // Edit recalculates server-side
    const updated = await request(app)
      .patch(`/api/v1/healthcare-cost/estimate/${estId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        items: [
          { name: 'Root Canal + Crown', category: 'DENTAL', quantity: 1, unit: 'tooth', unitPrice: 9000 },
        ],
        discount: 500,
        confirmedInsuranceCoverage: 2000,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.estimate.subtotal).toBe(9000);
    expect(updated.body.data.estimate.outOfPocketEstimate).toBe(6500);

    // PDF export
    const pdf = await request(app)
      .post(`/api/v1/healthcare-cost/estimate/${estId}/pdf`)
      .set('Authorization', `Bearer ${userAToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 4).toString('ascii')).toBe('%PDF');

    // Delete
    const del = await request(app)
      .delete(`/api/v1/healthcare-cost/estimate/${estId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(del.status).toBe(200);
  });

  it('handles AI-assisted estimation safely without inventing prices when DB data is missing', async () => {
    const res = await request(app).post('/api/v1/healthcare-cost/estimate/ai').send({
      prompt: 'I need an estimate for dental root canal treatment in Jaipur.',
      language: 'en',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.estimateStatus).toBe('INSUFFICIENT_PRICING_DATA');
    expect(res.body.data.costRange.minimum).toBeNull();
    expect(res.body.data.costRange.maximum).toBeNull();
    expect(Array.isArray(res.body.data.suggestedExpenseCategories)).toBe(true);
    expect(res.body.data.disclaimer).toMatch(/not a hospital quotation/i);
  });
});
