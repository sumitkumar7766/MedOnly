import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { MedicineProductModel } from '../models/Medicine.model';
import { PharmacyPriceModel } from '../models/PharmacyPrice.model';
import {
  computePriceOptimization,
  evaluateEquivalence,
} from '../modules/medicines/medicineEquivalenceService';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let patientToken = '';

const demoProv = () => ({
  sourceName: 'DEMO_TEST_SOURCE',
  sourceType: 'DEMO_SEED',
  verificationStatus: 'DEMO_ILLUSTRATIVE' as const,
  lastUpdatedAt: new Date().toISOString(),
});

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  app = createApp();

  const reg = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({
      fullName: 'Med Optimizer Patient',
      email: 'medpatient@example.com',
      phone: '9876543211',
      password: 'StrongPassword123',
    });
  patientToken = reg.body.data.accessToken;
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Medicine Equivalence Service (Deterministic Unit Tests)', () => {
  const base = {
    activeIngredients: [{ name: 'Amlodipine', strength: '5', unit: 'mg' }],
    dosageForm: 'Tablet',
    route: 'Oral',
    releaseType: 'IMMEDIATE',
    isCombination: false,
    narrowTherapeuticIndex: false,
  };

  it('returns EXACT_EQUIVALENT for identical composition, form, route, and release type', () => {
    const res = evaluateEquivalence(base, {
      ...base,
      dosageForm: 'tablet',
      route: 'oral',
      releaseType: 'IR',
    });
    expect(res.status).toBe('EXACT_EQUIVALENT');
    expect(res.reasons).toHaveLength(0);
  });

  it('rejects different strengths (5 mg vs 10 mg)', () => {
    const res = evaluateEquivalence(base, {
      ...base,
      activeIngredients: [{ name: 'Amlodipine', strength: '10', unit: 'mg' }],
    });
    expect(res.status).toBe('NOT_EQUIVALENT');
    expect(res.reasons.join(' ')).toMatch(/strengths|ingredients/i);
  });

  it('rejects different release types (IMMEDIATE vs EXTENDED)', () => {
    const res = evaluateEquivalence(base, {
      ...base,
      releaseType: 'EXTENDED',
    });
    expect(res.status).toBe('NOT_EQUIVALENT');
    expect(res.reasons.join(' ')).toMatch(/release/i);
  });

  it('rejects different dosage forms (Tablet vs Capsule)', () => {
    const res = evaluateEquivalence(base, {
      ...base,
      dosageForm: 'Capsule',
    });
    expect(res.status).toBe('NOT_EQUIVALENT');
    expect(res.reasons.join(' ')).toMatch(/dosage form/i);
  });

  it('rejects different routes (Oral vs Intravenous)', () => {
    const res = evaluateEquivalence(base, {
      ...base,
      route: 'Intravenous',
    });
    expect(res.status).toBe('NOT_EQUIVALENT');
    expect(res.reasons.join(' ')).toMatch(/route/i);
  });

  it('rejects single vs combination ingredients', () => {
    const res = evaluateEquivalence(base, {
      ...base,
      isCombination: true,
      activeIngredients: [
        { name: 'Amlodipine', strength: '5', unit: 'mg' },
        { name: 'Atenolol', strength: '50', unit: 'mg' },
      ],
    });
    expect(res.status).toBe('NOT_EQUIVALENT');
    expect(res.reasons.join(' ')).toMatch(/combination/i);
  });

  it('returns INSUFFICIENT_DATA when active ingredient strength or unit is missing', () => {
    const res = evaluateEquivalence(base, {
      ...base,
      activeIngredients: [{ name: 'Amlodipine', strength: '', unit: 'mg' }],
    });
    expect(res.status).toBe('INSUFFICIENT_DATA');
  });

  it('returns REQUIRES_PHARMACIST_REVIEW for narrow therapeutic index medicines', () => {
    const nti = {
      ...base,
      activeIngredients: [{ name: 'Levothyroxine', strength: '50', unit: 'mcg' }],
      narrowTherapeuticIndex: true,
    };
    const res = evaluateEquivalence(nti, nti);
    expect(res.status).toBe('REQUIRES_PHARMACIST_REVIEW');
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('computes normalized price optimization across different pack sizes', () => {
    const mk = (id: string, price: number, packSize: number) => ({
      id,
      medicineId: id,
      brandName: id,
      genericName: 'Paracetamol',
      isGeneric: id === 'gen',
      activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'IMMEDIATE',
      isCombination: false,
      narrowTherapeuticIndex: false,
      packSize,
      packUnit: 'tablet',
      manufacturer: 'Demo',
      price,
      pricePerUnit: Math.round((price / packSize) * 100) / 100,
      currency: 'INR',
      inStock: null,
      dataSource: 'DEMO',
      isDemo: true,
      lastUpdatedAt: new Date().toISOString(),
      provenance: demoProv(),
    });
    // Ref: 15 tablets for ₹30 (₹2/tab); Alt: 10 tablets for ₹10 (₹1/tab -> normalized 15 tabs = ₹15, 50% lower)
    const opt = computePriceOptimization(mk('ref', 30, 15), [mk('gen', 10, 10)]);
    expect(opt.lowestUnitPrice).toBe(1);
    expect(opt.highestUnitPrice).toBe(2);
    expect(opt.lowestNormalizedPackPrice).toBe(15);
    expect(opt.highestNormalizedPackPrice).toBe(30);
    expect(opt.maxSavingsAmount).toBe(15);
    expect(opt.maxSavingsPercent).toBe(50);
    expect(opt.onlyDemoPrices).toBe(true);
  });
});

describe('Medicine Optimizer API Integration Tests', () => {
  let amloBrandId = '';
  let amloGenId = '';
  let amlo10Id = '';
  let amloNoPriceId = '';

  beforeAll(async () => {
    const amloBrand = await MedicineProductModel.create({
      medicineId: 'MED-BH-05',
      brandName: 'DemoAmlo 5',
      genericName: 'Amlodipine',
      isGeneric: false,
      category: 'Cardiac & BP',
      activeIngredients: [{ name: 'Amlodipine', strength: '5', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'IMMEDIATE',
      packSize: 15,
      packUnit: 'tablet',
      manufacturer: 'MedOnly Demo Pharma Labs',
      price: 75,
      currency: 'INR',
      dataSource: 'DEMO_SEED',
      isDemo: true,
      lastUpdatedAt: new Date('2026-12-01'),
      provenance: demoProv(),
    });
    const amloGen = await MedicineProductModel.create({
      // Deliberately DIFFERENT medicineId to prove the MED-BH-05 vs MED-BH-05-GEN fix works!
      medicineId: 'MED-BH-05-GEN',
      brandName: 'Amlodipine Generic (Demo)',
      genericName: 'Amlodipine',
      isGeneric: true,
      category: 'Cardiac & BP',
      activeIngredients: [{ name: 'Amlodipine', strength: '5', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'IMMEDIATE',
      packSize: 10,
      packUnit: 'tablet',
      manufacturer: 'JanDemo Generics Bhopal',
      price: 20,
      currency: 'INR',
      dataSource: 'DEMO_SEED',
      isDemo: true,
      lastUpdatedAt: new Date('2026-12-10'),
      provenance: demoProv(),
    });
    const amlo10 = await MedicineProductModel.create({
      medicineId: 'MED-BH-05-10',
      brandName: 'DemoAmlo 10mg',
      genericName: 'Amlodipine',
      isGeneric: false,
      category: 'Cardiac & BP',
      activeIngredients: [{ name: 'Amlodipine', strength: '10', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'IMMEDIATE',
      packSize: 10,
      packUnit: 'tablet',
      manufacturer: 'MedOnly Demo Pharma Labs',
      price: 90,
      currency: 'INR',
      dataSource: 'DEMO_SEED',
      isDemo: true,
      provenance: demoProv(),
    });
    await MedicineProductModel.create({
      medicineId: 'MED-BH-05-ER',
      brandName: 'DemoAmlo ER 5',
      genericName: 'Amlodipine',
      isGeneric: false,
      category: 'Cardiac & BP',
      activeIngredients: [{ name: 'Amlodipine', strength: '5', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'EXTENDED',
      packSize: 10,
      packUnit: 'tablet',
      manufacturer: 'MedOnly Demo Pharma Labs',
      price: 50,
      currency: 'INR',
      dataSource: 'DEMO_SEED',
      isDemo: true,
      provenance: demoProv(),
    });
    const amloNoPrice = await MedicineProductModel.create({
      medicineId: 'MED-BH-05-NOPRICE',
      brandName: 'DemoAmlo NoPrice',
      genericName: 'Amlodipine',
      isGeneric: false,
      category: 'Cardiac & BP',
      activeIngredients: [{ name: 'Amlodipine', strength: '5', unit: 'mg' }],
      dosageForm: 'Tablet',
      route: 'Oral',
      releaseType: 'IMMEDIATE',
      packSize: 10,
      packUnit: 'tablet',
      manufacturer: 'MedOnly Demo Pharma Labs',
      price: null,
      currency: 'INR',
      dataSource: 'DEMO_SEED',
      isDemo: true,
      provenance: demoProv(),
    });

    amloBrandId = amloBrand._id.toString();
    amloGenId = amloGen._id.toString();
    amlo10Id = amlo10._id.toString();
    amloNoPriceId = amloNoPrice._id.toString();

    await PharmacyPriceModel.create([
      {
        medicineId: amloBrand._id,
        pharmacyName: '[DEMO] Bhopal Pharmacy B',
        mrp: 80,
        sellingPrice: 70,
        packSize: 15,
        packUnit: 'tablet',
        availability: 'UNAVAILABLE',
        source: 'ILLUSTRATIVE DEMO',
        isVerified: false,
        isDemo: true,
        lastUpdatedAt: new Date('2026-12-05'),
      },
      {
        medicineId: amloBrand._id,
        pharmacyName: '[DEMO] Bhopal Pharmacy A',
        mrp: 75,
        sellingPrice: 60,
        packSize: 15,
        packUnit: 'tablet',
        availability: 'UNAVAILABLE',
        source: 'ILLUSTRATIVE DEMO',
        isVerified: false,
        isDemo: true,
        lastUpdatedAt: new Date('2026-12-12'),
      },
    ]);
  });

  it('returns UTF-8 JSON charset header and supports partial, brand, generic, and filter searches', async () => {
    const res = await request(app).get('/api/v1/medicines/search?q=amlodip');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/charset=utf-8/i);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(4);
    expect(res.body.data.pagination.total).toBeGreaterThanOrEqual(4);

    const genericOnly = await request(app).get('/api/v1/medicines?type=GENERIC&q=amlodipine');
    expect(genericOnly.status).toBe(200);
    expect(genericOnly.body.data.items).toHaveLength(1);
    expect(genericOnly.body.data.items[0].id).toBe(amloGenId);
    expect(genericOnly.body.data.items[0].isDemo).toBe(true);

    const byBrand = await request(app).get('/api/v1/medicines/search?q=DemoAmlo%2010');
    expect(byBrand.status).toBe(200);
    expect(byBrand.body.data.items.map((i: { id: string }) => i.id)).toContain(amlo10Id);

    const facets = await request(app).get('/api/v1/medicines/facets');
    expect(facets.status).toBe(200);
    expect(facets.body.data.dosageForms).toContain('Tablet');
    expect(facets.body.data.categories).toContain('Cardiac & BP');
  });

  it('matches strictly equivalent formulations across different medicineIds and rejects 10mg & ER', async () => {
    const res = await request(app).get(`/api/v1/medicines/${amloBrandId}/compare`);
    expect(res.status).toBe(200);
    const altIds = res.body.data.alternatives.map((a: { product: { id: string } }) => a.product.id);
    expect(altIds).toContain(amloGenId);
    expect(altIds).toContain(amloNoPriceId);
    expect(altIds).not.toContain(amlo10Id);
    const rejectedNames = res.body.data.rejectedCandidates.map((r: { brandName: string }) => r.brandName);
    expect(rejectedNames).toContain('DemoAmlo 10mg');
    expect(rejectedNames).toContain('DemoAmlo ER 5');

    // Normalized savings: Brand ₹75/15 = ₹5/tab; Generic ₹20/10 = ₹2/tab -> 60% lower!
    const genAlt = res.body.data.alternatives.find(
      (a: { product: { id: string } }) => a.product.id === amloGenId,
    );
    expect(genAlt.equivalenceStatus).toBe('EXACT_EQUIVALENT');
    expect(genAlt.perUnitPrice).toBe(2);
    expect(genAlt.potentialSavingsPercent).toBe(60);
    expect(res.body.data.livePharmacyAvailable).toBe(false);
    expect(res.body.data.optimization.onlyDemoPrices).toBe(true);
  });

  it('returns sorted pharmacy prices and honest unavailable status for demo-only data', async () => {
    const asc = await request(app).get(`/api/v1/medicines/${amloBrandId}/prices?sort=price_asc`);
    expect(asc.status).toBe(200);
    expect(asc.body.data.livePharmacyAvailable).toBe(false);
    expect(asc.body.data.message).toBe('Live pharmacy pricing is currently unavailable.');
    expect(asc.body.data.items[0].sellingPrice).toBe(60);
    expect(asc.body.data.items[1].sellingPrice).toBe(70);

    const desc = await request(app).get(`/api/v1/medicines/${amloBrandId}/prices?sort=price_desc`);
    expect(desc.body.data.items[0].sellingPrice).toBe(70);

    const byName = await request(app).get(`/api/v1/medicines/${amloBrandId}/prices?sort=name_asc`);
    expect(byName.body.data.items[0].pharmacyName).toBe('[DEMO] Bhopal Pharmacy A');

    const hist = await request(app).get(`/api/v1/medicines/${amloBrandId}/price-history`);
    expect(hist.status).toBe(200);
    expect(hist.body.data.hasHistoricalData).toBe(true);
    expect(hist.body.data.points).toHaveLength(2);
  });

  it('rejects invalid ObjectIds with 400 and supports authenticated saved medicines CRUD', async () => {
    const bad = await request(app).get('/api/v1/medicines/not-a-valid-id');
    expect(bad.status).toBe(400);

    const unauth = await request(app)
      .post('/api/v1/patient/saved-medicines')
      .send({ medicineId: amloBrandId });
    expect(unauth.status).toBe(401);

    const save = await request(app)
      .post('/api/v1/patient/saved-medicines')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ medicineId: amloBrandId });
    expect(save.status).toBe(201);
    const savedId = save.body.data.id;

    const list = await request(app)
      .get('/api/v1/patient/saved-medicines')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.items.some((i: { medicineId: string }) => i.medicineId === amloBrandId)).toBe(true);

    const del = await request(app)
      .delete(`/api/v1/patient/saved-medicines/${savedId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(del.status).toBe(200);
  });
});
