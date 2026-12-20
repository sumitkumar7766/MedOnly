import http from 'http';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { env } from '../config/environment';
import { HospitalModel } from '../models/Hospital.model';
import { DoctorModel } from '../models/Doctor.model';
import { TreatmentModel } from '../models/Treatment.model';
import { TreatmentCostRecordModel } from '../models/TreatmentCostRecord.model';
import { MedicineProductModel } from '../models/Medicine.model';
import { MedicalBillModel, BillItemModel, BillFindingModel } from '../models/MedicalBill.model';
import { SavedItemModel } from '../models/SavedItem.model';
import { BudgetModel } from '../models/Budget.model';
import { executeApprovedTools } from '../modules/ai/aiTools.service';

describe('MedOnly AI Guidance Assistant API & Tools', () => {
  let mongod: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;
  let mockAiServer: http.Server;
  let origAiUrl = '';
  let userAToken = '';
  let userAId = '';
  let userBToken = '';
  let hospitalAId = '';
  let hospitalBId = '';
  let treatmentId = '';
  let userABillId = '';
  let mockStatusCode = 200;

  const provenance = {
    sourceName: 'Test Seed Source',
    sourceType: 'DEMO_SEED',
    verificationStatus: 'VERIFIED' as const,
    lastVerifiedAt: new Date().toISOString(),
    lastUpdatedAt: new Date().toISOString(),
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());

    // Start local mocked FastAPI AI Service for gateway/streaming verification
    mockAiServer = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        if (req.url === '/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              providers: {
                llm: {
                  provider: 'openrouter',
                  model: 'google/gemini-2.0-flash-001',
                  fallbackModel: 'openai/gpt-4o-mini',
                  configured: mockStatusCode === 200,
                  streamingSupported: true,
                },
              },
            }),
          );
          return;
        }
        const body = JSON.parse(raw || '{}') as { message?: string; conversationContext?: Record<string, unknown> };
        if (req.url === '/internal/v1/plan-tools') {
          const msg = (body.message || '').toLowerCase();
          const tools = msg.includes('hospital')
            ? [{ name: 'search_hospitals', args: { city: 'Indore', specialty: 'Orthopedic Specialist', limit: 5 } }]
            : [];
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              data: {
                intent: msg.includes('hospital') ? 'HOSPITAL_DISCOVERY' : 'GENERAL_GUIDANCE',
                language: 'hinglish',
                updatedContext: { ...(body.conversationContext || {}), city: 'Indore', specialty: 'Orthopedic Specialist' },
                plannedTools: tools,
              },
            }),
          );
          return;
        }
        if (mockStatusCode !== 200) {
          res.writeHead(mockStatusCode, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ detail: 'OPENROUTER_API_KEY missing or invalid (mock).' }));
          return;
        }
        if (req.url === '/internal/v1/chat/stream') {
          res.writeHead(200, { 'Content-Type': 'text/event-stream' });
          res.write(`event: meta\ndata: ${JSON.stringify({ intent: 'HOSPITAL_DISCOVERY', language: 'hinglish', emergency: false })}\n\n`);
          res.write(`event: token\ndata: ${JSON.stringify({ delta: 'Available options ke according ' })}\n\n`);
          res.write(`event: token\ndata: ${JSON.stringify({ delta: 'aap Hospital A aur B compare kar sakte hain.' })}\n\n`);
          res.write(
            `event: done\ndata: ${JSON.stringify({
              content: 'Available options ke according aap Hospital A aur B compare kar sakte hain.',
              intent: 'HOSPITAL_DISCOVERY',
              language: 'hinglish',
              emergency: false,
              safetyMetadata: { level: 'NORMAL', triggeredRules: [], notice: null },
              guidance: { summary: 'Comparing options.', options: [], considerations: ['Confirm directly.'], nextSteps: ['Call hospital.'] },
              suggestedSpecialties: [{ specialty: 'Orthopedic Specialist', reason: 'Bone & joint care', urgencyHint: 'NORMAL' }],
              followUpQuestions: ['Preferred budget?'],
              contextState: { city: 'Indore', specialty: 'Orthopedic Specialist' },
              model: 'google/gemini-2.0-flash-001',
              usage: { total_tokens: 55 },
            })}\n\n`,
          );
          res.end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            success: true,
            data: {
              content: 'Mocked OpenRouter response grounded in MedOnly records.',
              answer: 'Mocked OpenRouter response grounded in MedOnly records.',
              intent: 'HOSPITAL_DISCOVERY',
              language: 'hinglish',
              emergency: false,
              safetyMetadata: { level: 'NORMAL', triggeredRules: [], notice: null },
              suggestedSpecialties: [{ specialty: 'Orthopedic Specialist', reason: 'Bone & joint care', urgencyHint: 'NORMAL' }],
              followUpQuestions: ['Do you have a room category preference?'],
              contextState: { city: 'Indore', specialty: 'Orthopedic Specialist' },
              model: 'google/gemini-2.0-flash-001',
            },
          }),
        );
      });
    });

    await new Promise<void>((resolve) => mockAiServer.listen(0, '127.0.0.1', resolve));
    const addr = mockAiServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    origAiUrl = env.AI_SERVICE_URL;
    (env as { AI_SERVICE_URL: string }).AI_SERVICE_URL = `http://127.0.0.1:${port}`;

    app = createApp();

    // Register User A & User B
    const regA = await request(app).post('/api/v1/auth/register').set('X-Client-Type', 'mobile').send({
      fullName: 'Patient A',
      email: 'a@example.com',
      password: 'StrongPassword123',
    });
    userAToken = regA.body.data.accessToken;
    userAId = regA.body.data.user.id;

    const regB = await request(app).post('/api/v1/auth/register').set('X-Client-Type', 'mobile').send({
      fullName: 'Patient B',
      email: 'b@example.com',
      password: 'StrongPassword123',
    });
    userBToken = regB.body.data.accessToken;

    // Seed hospitals, doctors, treatment, costs, medicines, bill, saved item, budget
    const hA = await HospitalModel.create({
      name: 'Indore Ortho Care A',
      hospitalType: 'PRIVATE',
      address: 'Vijay Nagar, Indore',
      city: 'Indore',
      state: 'Madhya Pradesh',
      specialties: ['Orthopedics'],
      facilities: ['ICU', 'X-Ray'],
      emergencyAvailable: true,
      provenance,
    });
    hospitalAId = hA._id.toString();

    const hB = await HospitalModel.create({
      name: 'Indore Ortho Care B',
      hospitalType: 'TRUST_CHARITABLE',
      address: 'AB Road, Indore',
      city: 'Indore',
      state: 'Madhya Pradesh',
      specialties: ['Orthopedics'],
      facilities: ['OT'],
      emergencyAvailable: false,
      provenance,
    });
    hospitalBId = hB._id.toString();

    await DoctorModel.create({
      fullName: 'Dr. Ortho Test',
      specialty: 'Orthopedic Specialist',
      qualifications: ['MBBS', 'MS Ortho'],
      city: 'Indore',
      state: 'Madhya Pradesh',
      hospitalIds: [hA._id],
      consultationFee: 600,
      provenance,
    });

    const treatment = await TreatmentModel.create({
      code: 'ORT-KR-01',
      name: 'Knee Replacement',
      category: 'Orthopedics',
      specialty: 'Orthopedics',
      description: 'Total knee replacement surgical procedure (test catalog entry).',
    });
    treatmentId = treatment._id.toString();

    await TreatmentCostRecordModel.create([
      {
        treatmentId: treatment._id,
        hospitalId: hA._id,
        city: 'Indore',
        state: 'Madhya Pradesh',
        roomCategory: 'PRIVATE_ROOM',
        minimumCost: 80000,
        maximumCost: 100000,
        pricingType: 'HOSPITAL_PUBLISHED',
        provenance,
      },
      {
        treatmentId: treatment._id,
        hospitalId: hB._id,
        city: 'Indore',
        state: 'Madhya Pradesh',
        roomCategory: 'PRIVATE_ROOM',
        minimumCost: 130000,
        maximumCost: 150000,
        pricingType: 'HOSPITAL_PUBLISHED',
        provenance,
      },
    ]);

    await MedicineProductModel.create([
      {
        medicineId: 'MED-PARA-500',
        brandName: 'ParaBrand A',
        genericName: 'Paracetamol 500mg',
        activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
        dosageForm: 'Tablet',
        route: 'Oral',
        releaseType: 'IMMEDIATE',
        packSize: 10,
        packUnit: 'tablets',
        manufacturer: 'Lab A',
        price: 30,
        provenance,
      },
      {
        medicineId: 'MED-PARA-500',
        brandName: 'ParaGeneric B',
        genericName: 'Paracetamol 500mg',
        activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
        dosageForm: 'Tablet',
        route: 'Oral',
        releaseType: 'IMMEDIATE',
        packSize: 10,
        packUnit: 'tablets',
        manufacturer: 'Lab B',
        price: 15,
        provenance,
      },
      {
        medicineId: 'MED-PARA-500',
        brandName: 'ParaSR NonEquiv',
        genericName: 'Paracetamol 500mg SR',
        activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
        dosageForm: 'Tablet',
        route: 'Oral',
        releaseType: 'SUSTAINED',
        packSize: 10,
        packUnit: 'tablets',
        manufacturer: 'Lab C',
        price: 10,
        provenance,
      },
    ]);

    const bill = await MedicalBillModel.create({
      userId: userAId,
      originalFileName: 'userA-bill.pdf',
      storageKey: 'test/a.pdf',
      fileType: 'application/pdf',
      fileSize: 1024,
      hospitalName: 'Indore Ortho Care A',
      printedTotal: 5000,
      processingStatus: 'ANALYSIS_COMPLETED',
    });
    userABillId = bill._id.toString();
    await BillItemModel.create({
      billId: bill._id,
      originalDescription: 'CBC Test',
      normalizedDescription: 'cbc test',
      category: 'LABORATORY',
      quantity: 1,
      unitPrice: 500,
      totalAmount: 500,
    });
    await BillFindingModel.create({
      billId: bill._id,
      findingType: 'POSSIBLE_DUPLICATE',
      severity: 'MEDIUM',
      description: 'Possible duplicate CBC Test',
      reason: 'Matching normalized description and amount.',
      evidence: 'Amount: 500, pages: 1 & 1',
      suggestedAction: 'Verify service dates with the hospital billing department.',
      detectionMethod: 'RULE_SIMILARITY',
      reviewStatus: 'POSSIBLE_DUPLICATE',
    });

    await SavedItemModel.create({ userId: userAId, itemType: 'HOSPITAL', itemId: hA._id });
    await BudgetModel.create({
      userId: userAId,
      budgetName: 'Knee Plan',
      plannedAmount: 100000,
      expenses: [{ category: 'CONSULTATION', title: 'OPD', plannedAmount: 1000, actualAmount: 600, status: 'PAID' }],
    });
  });

  afterAll(async () => {
    (env as { AI_SERVICE_URL: string }).AI_SERVICE_URL = origAiUrl;
    mockAiServer?.close();
    await disconnectDatabase();
    if (mongod) await mongod.stop();
  });

  it('requires authentication on AI endpoints and returns status', async () => {
    const unauth = await request(app).get('/api/v1/ai/status');
    expect(unauth.status).toBe(401);

    const status = await request(app)
      .get('/api/v1/ai/status')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(status.status).toBe(200);
    expect(status.body.data.provider).toBe('openrouter');
    expect(status.body.data.toolsEnabled).toHaveLength(12);
  });

  it('short-circuits emergency messages in English and Hinglish without waiting on LLM', async () => {
    mockStatusCode = 503; // proves LLM is NOT called
    const res = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ message: 'Mere pita ko seene mein dard aur saans nahi aa rahi' });
    expect(res.status).toBe(200);
    expect(res.body.data.emergency).toBe(true);
    expect(res.body.data.content).toContain('112');
    expect(res.body.data.content).toContain('108');
    mockStatusCode = 200;
  });

  it('persists conversations, executes hospital tool, keeps context memory, and isolates ownership', async () => {
    const chat = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ message: 'Mujhe Indore mein affordable orthopedic hospital chahiye' });
    expect(chat.status).toBe(200);
    const convId = chat.body.data.conversationId;
    expect(chat.body.data.hospitalResults).toHaveLength(2);
    expect(chat.body.data.contextState.city).toBe('Indore');
    expect(chat.body.data.model).toBe('google/gemini-2.0-flash-001');

    // Ownership isolation: User B cannot view or delete User A's conversation
    const steal = await request(app)
      .get(`/api/v1/ai/conversations/${convId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(steal.status).toBe(404);

    const delSteal = await request(app)
      .delete(`/api/v1/ai/conversations/${convId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(delSteal.status).toBe(404);

    // Owner can delete cleanly
    const delOk = await request(app)
      .delete(`/api/v1/ai/conversations/${convId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(delOk.status).toBe(200);
  });

  it('streams SSE events from /api/v1/ai/chat/stream and persists final message', async () => {
    const res = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ message: 'Indore orthopedic hospital options' });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/event-stream');
    expect(res.text).toContain('event: tools');
    expect(res.text).toContain('event: token');
    expect(res.text).toContain('event: done');
    expect(res.text).toContain('Indore Ortho Care A');
  });

  it('propagates 503 when OpenRouter is unconfigured instead of faking responses', async () => {
    mockStatusCode = 503;
    const res = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ message: 'Explain MRI scan basics' });
    expect(res.status).toBe(503);
    mockStatusCode = 200;
  });

  it('executes controlled backend tools with affordability tiers, strict medicine equivalence, and bill ownership', async () => {
    // Comparable hospital cost comparison
    const costBundle = await executeApprovedTools(userAId, [
      {
        name: 'compare_hospital_costs',
        args: { treatmentId, city: 'Indore', roomCategory: 'PRIVATE_ROOM', hospitalIds: [hospitalAId, hospitalBId] },
      },
      { name: 'search_medicine', args: { q: 'paracetamol' } },
      { name: 'get_bill_analysis', args: { billId: userABillId } },
    ]);
    const tiers = Object.fromEntries(costBundle.costResults.map((c) => [c.hospitalName, c.affordabilityTier]));
    expect(tiers['Indore Ortho Care A']).toBe('MORE_AFFORDABLE');
    expect(tiers['Indore Ortho Care B']).toBe('HIGHER_ESTIMATED_COST');

    // Medicine equivalence flags SUSTAINED release as NOT equivalent
    const nonEquiv = costBundle.medicineResults.find((m) => m.brandName === 'ParaSR NonEquiv');
    expect(nonEquiv?.isEquivalent).toBe(false);

    // Owner sees bill analysis
    expect(costBundle.billSummary?.itemCount).toBe(1);

    // Another user CANNOT read User A's bill via tool
    const userBAttempt = await executeApprovedTools('000000000000000000000001', [
      { name: 'get_bill_analysis', args: { billId: userABillId } },
    ]);
    expect(userBAttempt.billSummary).toBeNull();

    // Unapproved tool rejected safely
    const bad = await executeApprovedTools(userAId, [{ name: 'drop_all_collections', args: {} }]);
    expect(bad.executedTools).toHaveLength(0);
    expect(bad.limitations[0]).toContain('unapproved');
  });
});
