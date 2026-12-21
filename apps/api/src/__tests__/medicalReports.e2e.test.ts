import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { MedicineProductModel } from '../models/Medicine.model';
import { DiagnosticCostRecordModel, DiagnosticTestModel } from '../models/Diagnostic.model';
import { detectReportCategory, estimateReportCosts } from '../modules/reports/reportSimplifier.service';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let userAToken = '';
let userBToken = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  app = createApp();

  const regA = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({
      fullName: 'Report Patient A',
      email: 'reporta@example.com',
      phone: '9876543231',
      password: 'StrongPassword123',
    });
  userAToken = regA.body.data.accessToken;

  const regB = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({
      fullName: 'Report Patient B',
      email: 'reportb@example.com',
      phone: '9876543232',
      password: 'StrongPassword123',
    });
  userBToken = regB.body.data.accessToken;

  const prov = {
    sourceName: 'DEMO_REPORT_TEST',
    sourceType: 'DEMO_SEED',
    verificationStatus: 'DEMO_ILLUSTRATIVE' as const,
    lastUpdatedAt: new Date().toISOString(),
  };

  await MedicineProductModel.create({
    medicineId: 'MED-REP-PARA',
    brandName: 'DemoParacet 500',
    genericName: 'Paracetamol',
    activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
    dosageForm: 'Tablet',
    route: 'Oral',
    releaseType: 'IMMEDIATE',
    packSize: 10,
    packUnit: 'tablet',
    manufacturer: 'Demo Pharma',
    price: 20,
    isDemo: true,
    provenance: prov,
  });

  const cbc = await DiagnosticTestModel.create({
    code: 'TEST-CBC-REP',
    name: 'Complete Blood Count',
    category: 'Pathology',
    description: 'CBC panel',
  });

  await DiagnosticCostRecordModel.create({
    diagnosticTestId: cbc._id,
    providerName: 'Demo Bhopal Lab',
    city: 'Bhopal',
    minimumPrice: 300,
    maximumPrice: 500,
    currency: 'INR',
    pricingType: 'DEMO_ILLUSTRATIVE',
    provenance: prov,
  });
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('AI Medical Report Simplifier E2E', () => {
  it('classifies common medical report categories accurately', () => {
    expect(detectReportCategory('Complete Blood Count (CBC) Haemoglobin: 11.2')).toContain('CBC');
    expect(detectReportCategory('MRI Brain with contrast')).toContain('MRI');
    expect(detectReportCategory('Thyroid Profile TSH: 4.5')).toContain('Thyroid');
    expect(detectReportCategory('Hospital Discharge Summary')).toContain('Discharge');
  });

  it('rejects unauthenticated access and invalid/corrupted uploads', async () => {
    const unauth = await request(app).get('/api/v1/medical-reports');
    expect(unauth.status).toBe(401);

    const badFile = await request(app)
      .post('/api/v1/medical-reports/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('files', Buffer.from('corrupted-fake-script-content'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(badFile.status).toBe(400);
  });

  it('uploads valid PDF, honestly reports OCR unavailable without fabricating text, and supports paste-text analysis + ownership isolation', async () => {
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF');
    const upPdf = await request(app)
      .post('/api/v1/medical-reports/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .field('title', 'Sample CBC Report')
      .field('selectedLanguage', 'hi')
      .attach('files', validPdf, { filename: 'cbc.pdf', contentType: 'application/pdf' });
    expect(upPdf.status).toBe(201);
    const reportId = upPdf.body.data.report.id;
    expect(upPdf.body.data.report.ocrStatus).toBe('UNAVAILABLE');
    expect(upPdf.body.data.report.extractedTextAvailable).toBe(false);

    // Ownership isolation: User B cannot read/delete User A's report
    const otherRead = await request(app)
      .get(`/api/v1/medical-reports/${reportId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(otherRead.status).toBe(404);

    // Analyze with verified pasted CBC report text
    const analyze = await request(app)
      .post(`/api/v1/medical-reports/${reportId}/analyze`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        selectedLanguage: 'hi',
        city: 'Bhopal',
        reportText: 'Complete Blood Count\nHemoglobin: 10.5 g/dL (Ref: 13.0 - 17.0)\nWBC: 7.2 10^3/uL (Ref: 4.0 - 11.0)',
      });
    expect(analyze.status).toBe(200);
    expect(analyze.body.data.report.processingStatus).toBe('COMPLETED');
    const results = analyze.body.data.report.structuredAnalysis.testResults;
    expect(results.length).toBeGreaterThanOrEqual(2);
    expect(results[0].outsideReferenceRange).toBe(true);

    // Voice script endpoint returns validated narration text (no fake audio URL)
    const voice = await request(app)
      .post(`/api/v1/medical-reports/${reportId}/voice`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(voice.status).toBe(200);
    expect(voice.body.data.audioFileGenerated).toBe(false);
    expect(voice.body.data.narrationText.length).toBeGreaterThan(20);

    // Follow-up emergency safety detection
    const emerg = await request(app)
      .post(`/api/v1/medical-reports/${reportId}/questions`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ question: 'I have severe chest pain right now' });
    expect(emerg.status).toBe(200);
    expect(emerg.body.data.emergency).toBe(true);
    expect(emerg.body.data.answer).toContain('112');

    // Delete files & report
    const delFiles = await request(app)
      .delete(`/api/v1/medical-reports/${reportId}/files`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(delFiles.status).toBe(200);

    const del = await request(app)
      .delete(`/api/v1/medical-reports/${reportId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(del.status).toBe(200);
  });

  it('estimates documented medicine & diagnostic costs without mixing demo and verified totals', async () => {
    const cost = await estimateReportCosts(
      {
        reportOverview: { reportTitle: 'Test', reportCategory: 'CBC', summary: '' },
        symptomsMentioned: [],
        documentedDiagnosis: [],
        medicalFindings: [],
        testResults: [],
        prescribedMedicines: [{ name: 'Paracetamol', strength: '500 mg' }, { name: 'UnknownDrugXYZ' }],
        doctorInstructions: [],
        recommendedTests: [{ testName: 'Complete Blood Count', purpose: 'Check blood', status: 'ORDERED' }],
        followUpAppointments: [],
        precautions: [],
        uncertainFields: [],
        missingInformation: [],
        questionsForDoctor: [],
        emergencyDetected: false,
        disclaimer: '',
      },
      'Bhopal',
    );
    expect(cost.hasDemoPrices).toBe(true);
    expect(cost.hasVerifiedPrices).toBe(false);
    expect(cost.overallVerifiedMin).toBeNull();
    expect(cost.overallDemoMin).toBe(320); // ₹20 medicine + ₹300 diagnostic
    expect(cost.overallDemoMax).toBe(520); // ₹20 medicine + ₹500 diagnostic
    const unknown = cost.items.find((i) => i.itemName === 'UnknownDrugXYZ');
    expect(unknown?.available).toBe(false);
  });
});
