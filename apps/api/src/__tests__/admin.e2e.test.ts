import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { UserModel } from '../models/User.model';
import { MedicalBillModel } from '../models/MedicalBill.model';
import { ConversationModel } from '../models/Conversation.model';
import { MessageModel } from '../models/Message.model';
import { hashPassword } from '../utils/password';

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

describe('MedOnly Admin Panel RBAC, Privacy & Workflows E2E', () => {
  let superAdminId = '';
  let superAdminToken = '';
  let analystToken = '';
  let billingToken = '';
  let patientId = '';
  let patientToken = '';
  let hospitalId = '';
  let doctorId = '';
  let treatmentId = '';
  let pricingId = '';
  let failedBillId = '';
  let completedBillId = '';

  it('provisions patient, super admin, analyst, and billing admin accounts', async () => {
    const pw = await hashPassword('StrongAdminPass!123');
    const patient = await UserModel.create({
      fullName: 'Aarav Patient',
      email: 'aarav@patient.test',
      phone: '9876543210',
      passwordHash: pw,
      role: 'PATIENT',
      isActive: true,
    });
    patientId = patient._id.toString();

    const superAdmin = await UserModel.create({
      fullName: 'Root Super Admin',
      email: 'super@admin.test',
      phone: '9999900001',
      passwordHash: pw,
      role: 'ADMIN',
      adminRole: 'SUPER_ADMIN',
      isActive: true,
    });
    superAdminId = superAdmin._id.toString();

    await UserModel.create({
      fullName: 'ReadOnly Analyst',
      email: 'analyst@admin.test',
      passwordHash: pw,
      role: 'ADMIN',
      adminRole: 'ANALYST',
      isActive: true,
    });

    await UserModel.create({
      fullName: 'Billing Ops Admin',
      email: 'billing@admin.test',
      passwordHash: pw,
      role: 'ADMIN',
      adminRole: 'BILLING_ADMIN',
      isActive: true,
    });

    const login = async (email: string) => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'StrongAdminPass!123' });
      expect(res.status).toBe(200);
      return res.body.data.accessToken as string;
    };

    patientToken = await login('aarav@patient.test');
    superAdminToken = await login('super@admin.test');
    analystToken = await login('analyst@admin.test');
    billingToken = await login('billing@admin.test');
  });

  it('blocks unauthenticated and PATIENT access to admin endpoints', async () => {
    const noAuth = await request(app).get('/api/v1/admin/dashboard');
    expect(noAuth.status).toBe(401);

    const asPatient = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(asPatient.status).toBe(403);
  });

  it('enforces granular RBAC permissions for ANALYST and BILLING_ADMIN', async () => {
    // Analyst can view dashboard
    const dash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(dash.status).toBe(200);

    // Analyst CANNOT create hospitals or update platform settings
    const createHosp = await request(app)
      .post('/api/v1/admin/hospitals')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ name: 'Blocked Hospital', address: '1 Rd', city: 'Delhi', state: 'Delhi' });
    expect(createHosp.status).toBe(403);

    const patchSettings = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ maintenanceMode: true });
    expect(patchSettings.status).toBe(403);

    // Billing admin CANNOT suspend users
    const suspend = await request(app)
      .patch(`/api/v1/admin/users/${patientId}/status`)
      .set('Authorization', `Bearer ${billingToken}`)
      .send({ isActive: false });
    expect(suspend.status).toBe(403);
  });

  it('masks patient phone numbers and prevents deactivating the last active Super Admin', async () => {
    const users = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(users.status).toBe(200);
    const aarav = users.body.data.items.find((u: { email: string }) => u.email === 'aarav@patient.test');
    expect(aarav.phone).toBe('******3210');
    expect(aarav.passwordHash).toBeUndefined();

    const detail = await request(app)
      .get(`/api/v1/admin/users/${patientId}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.user.phone).toBe('******3210');
    expect(detail.body.data.privacyNotice).toBeDefined();

    const blockLast = await request(app)
      .patch(`/api/v1/admin/users/${superAdminId}/status`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isActive: false });
    expect(blockLast.status).toBe(400);
  });

  it('runs Hospital, Doctor, Specialty, Treatment, Pricing, Medicine, and DataSource CRUD + verification', async () => {
    const h = await request(app)
      .post('/api/v1/admin/hospitals')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        name: 'Metro Care Hospital',
        hospitalType: 'PRIVATE',
        address: '12 Ring Road',
        city: 'Delhi',
        state: 'Delhi',
        specialties: ['Orthopedics'],
      });
    expect(h.status).toBe(201);
    hospitalId = h.body.data.hospital.id;

    const verifyH = await request(app)
      .post(`/api/v1/admin/hospitals/${hospitalId}/verify`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ status: 'VERIFIED' });
    expect(verifyH.status).toBe(200);
    expect(verifyH.body.data.hospital.provenance.verificationStatus).toBe('VERIFIED');

    const d = await request(app)
      .post('/api/v1/admin/doctors')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ fullName: 'Dr. Meera Nair', specialty: 'Orthopedics', city: 'Delhi', state: 'Delhi' });
    expect(d.status).toBe(201);
    doctorId = d.body.data.doctor.id;

    const sp = await request(app)
      .post('/api/v1/admin/specialties')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        code: 'ORTHO',
        name: 'Orthopedics',
        description: 'Bones, joints, spine, and musculoskeletal care.',
        keywords: ['knee', 'bone'],
      });
    expect(sp.status).toBe(201);

    const tr = await request(app)
      .post('/api/v1/admin/treatments')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        code: 'KNEE_REP',
        name: 'Knee Replacement',
        category: 'Orthopedics',
        specialty: 'Orthopedics',
        description: 'Standard total knee replacement procedure.',
      });
    expect(tr.status).toBe(201);
    treatmentId = tr.body.data.treatment.id;

    const pr = await request(app)
      .post('/api/v1/admin/pricing')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        treatmentId,
        hospitalId,
        city: 'Delhi',
        state: 'Delhi',
        roomCategory: 'PRIVATE_ROOM',
        minimumCost: 180000,
        maximumCost: 260000,
      });
    expect(pr.status).toBe(201);
    pricingId = pr.body.data.record._id;

    const approvePr = await request(app)
      .post(`/api/v1/admin/pricing/${pricingId}/approve`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ status: 'VERIFIED' });
    expect(approvePr.status).toBe(200);

    const med = await request(app)
      .post('/api/v1/admin/medicines')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        brandName: 'ParaMed 500',
        genericName: 'Paracetamol',
        dosageForm: 'Tablet',
        route: 'Oral',
        packSize: 10,
        packUnit: 'tablets',
        manufacturer: 'MedTest Labs',
        price: 25,
        activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
      });
    expect(med.status).toBe(201);

    const src = await request(app)
      .post('/api/v1/admin/data-sources')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Official Price Registry', sourceType: 'GOVERNMENT_DIRECTORY', updateFrequency: 'MONTHLY' });
    expect(src.status).toBe(201);

    const queue = await request(app)
      .get('/api/v1/admin/verification-queue')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(queue.status).toBe(200);
    expect(queue.body.data.doctors.some((x: { id: string }) => x.id === doctorId)).toBe(true);
  });

  it('protects private bill contents and AI transcripts while allowing safe FAILED job retry', async () => {
    const failedBill = await MedicalBillModel.create({
      userId: patientId,
      originalFileName: 'secret-patient-bill.pdf',
      storageKey: 'bills/secret-1.pdf',
      fileType: 'application/pdf',
      fileSize: 102400,
      processingStatus: 'FAILED',
      processingError: 'OCR timeout',
    });
    failedBillId = failedBill._id.toString();

    const completedBill = await MedicalBillModel.create({
      userId: patientId,
      originalFileName: 'private-bill-2.pdf',
      storageKey: 'bills/secret-2.pdf',
      fileType: 'application/pdf',
      fileSize: 204800,
      processingStatus: 'ANALYSIS_COMPLETED',
    });
    completedBillId = completedBill._id.toString();

    const conv = await ConversationModel.create({
      userId: patientId,
      title: 'Private symptom chat',
    });
    await MessageModel.create({
      conversationId: conv._id,
      userId: patientId,
      role: 'user',
      content: 'CONFIDENTIAL_PATIENT_SYMPTOM_TEXT',
    });

    const jobs = await request(app)
      .get('/api/v1/admin/bills/jobs')
      .set('Authorization', `Bearer ${billingToken}`);
    expect(jobs.status).toBe(200);
    expect(JSON.stringify(jobs.body)).not.toContain('secret-patient-bill.pdf');
    expect(JSON.stringify(jobs.body)).not.toContain('bills/secret-1.pdf');

    // Retry allowed for FAILED
    const retryOk = await request(app)
      .post(`/api/v1/admin/bills/jobs/${failedBillId}/retry`)
      .set('Authorization', `Bearer ${billingToken}`);
    expect(retryOk.status).toBe(200);
    expect(retryOk.body.data.status).toBe('QUEUED');

    // Retry blocked for COMPLETED
    const retryBad = await request(app)
      .post(`/api/v1/admin/bills/jobs/${completedBillId}/retry`)
      .set('Authorization', `Bearer ${billingToken}`);
    expect(retryBad.status).toBe(400);

    // AI monitoring exposes aggregate only, no transcripts
    const aiMon = await request(app)
      .get('/api/v1/admin/ai/monitoring')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(aiMon.status).toBe(200);
    expect(aiMon.body.data.totals.conversations).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(aiMon.body)).not.toContain('CONFIDENTIAL_PATIENT_SYMPTOM_TEXT');
  });

  it('broadcasts notifications, updates platform settings, and records immutable audit logs', async () => {
    const notify = await request(app)
      .post('/api/v1/admin/notifications/send')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        title: 'Scheduled Maintenance',
        message: 'Platform updates tonight at 2 AM IST.',
        category: 'SYSTEM',
        target: 'ALL_PATIENTS',
      });
    expect(notify.status).toBe(201);
    expect(notify.body.data.recipientCount).toBe(1);

    const settings = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ dataRetentionDays: 365, featureFlags: { billAnalyzer: true } });
    expect(settings.status).toBe(200);
    expect(settings.body.data.settings.dataRetentionDays).toBe(365);

    const logs = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(logs.status).toBe(200);
    const actions = logs.body.data.items.map((l: { action: string }) => l.action);
    expect(actions).toContain('VERIFY_HOSPITAL');
    expect(actions).toContain('RETRY_BILL_JOB');
    expect(actions).toContain('BROADCAST_NOTIFICATION');
    expect(actions).toContain('UPDATE_SETTINGS');
  });
});
