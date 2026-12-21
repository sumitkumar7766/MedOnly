import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { UserModel } from '../models/User.model';
import { VerificationTokenModel } from '../models/HospitalPortal.model';
import { hashPassword } from '../utils/password';
import { hashToken } from '../utils/tokens';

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

describe('MedOnly Hospital Registration, Verification, Login & Isolation E2E', () => {
  let adminToken = '';
  let hospAToken = '';
  let hospAAppId = '';
  let hospAMongoId = '';
  let hospAId = '';
  let hospBToken = '';
  let hospBDocId = '';

  const baseReg = (suffix: string) => ({
    hospitalName: `Test Care Hospital ${suffix}`,
    hospitalType: 'PRIVATE',
    ownershipType: 'PRIVATE',
    facilityCategory: 'Multispecialty Hospital',
    country: 'India',
    state: 'Madhya Pradesh',
    district: 'Bhopal',
    city: 'Bhopal',
    locality: 'MP Nagar',
    pincode: '462011',
    address: `Plot ${suffix}, Demo Road, MP Nagar, Bhopal`,
    representativeName: `Rep ${suffix}`,
    designation: 'Director',
    officialEmail: `rep.${suffix.toLowerCase()}@example.com`,
    mobileNumber: '9000002001',
    authorityConfirmed: true,
    specialties: ['Cardiology', 'Orthopedics'],
    facilities: ['ICU', 'Emergency'],
    loginEmail: `hosp.${suffix.toLowerCase()}@example.com`,
    password: 'StrongHospital123',
    termsAccepted: true,
    privacyAccepted: true,
  });

  it('provisions an admin for verification workflow tests', async () => {
    const pw = await hashPassword('AdminVerify!123');
    await UserModel.create({
      fullName: 'Review Admin',
      email: 'reviewer@admin.test',
      passwordHash: pw,
      role: 'ADMIN',
      adminRole: 'SUPER_ADMIN',
      isActive: true,
    });
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reviewer@admin.test', password: 'AdminVerify!123' });
    expect(login.status).toBe(200);
    adminToken = login.body.data.accessToken;
  });

  it('rejects invalid PIN code, duplicate email, and missing consent', async () => {
    const badPin = await request(app)
      .post('/api/v1/hospitals/register')
      .send({ ...baseReg('BAD'), pincode: '123' });
    expect(badPin.status).toBe(400);

    const noConsent = await request(app)
      .post('/api/v1/hospitals/register')
      .send({ ...baseReg('NOC'), termsAccepted: false });
    expect(noConsent.status).toBe(400);
  });

  it('registers Hospital A as unpublished DRAFT with unique Application ID', async () => {
    const res = await request(app)
      .post('/api/v1/hospitals/register')
      .send(baseReg('ALPHA'));
    expect(res.status).toBe(201);
    expect(res.body.data.applicationId).toMatch(/^MED-HOSP-\d{4}-\d{6}$/);
    expect(res.body.data.status).toBe('DRAFT');
    hospAToken = res.body.data.accessToken;
    hospAAppId = res.body.data.applicationId;
    hospAMongoId = res.body.data.applicationMongoId;
    hospAId = res.body.data.hospitalId;

    // Duplicate email blocked
    const dup = await request(app)
      .post('/api/v1/hospitals/register')
      .send(baseReg('ALPHA'));
    expect(dup.status).toBe(409);

    // Unapproved hospital MUST NOT appear in public patient directory!
    const pubList = await request(app).get('/api/v1/hospitals?city=Bhopal');
    expect(pubList.status).toBe(200);
    expect(pubList.body.data.items.some((h: { id: string }) => h.id === hospAId)).toBe(false);
  });

  it('uploads private verification document with magic-byte check and submits application', async () => {
    // Reject fake non-PDF file
    const fakePdf = await request(app)
      .post(`/api/v1/hospitals/registration/${hospAMongoId}/documents`)
      .set('Authorization', `Bearer ${hospAToken}`)
      .field('documentType', 'HOSPITAL_REGISTRATION_CERTIFICATE')
      .attach('file', Buffer.from('not a real pdf content at all'), 'fake.pdf');
    expect(fakePdf.status).toBe(400);

    // Accept valid PDF header
    const validPdf = await request(app)
      .post(`/api/v1/hospitals/registration/${hospAMongoId}/documents`)
      .set('Authorization', `Bearer ${hospAToken}`)
      .field('documentType', 'HOSPITAL_REGISTRATION_CERTIFICATE')
      .attach('file', Buffer.from('%PDF-1.4\n%Demo test certificate\n%%EOF'), 'cert.pdf');
    expect(validPdf.status).toBe(201);
    hospBDocId = validPdf.body.data.document.id;

    // Submit application
    const submit = await request(app)
      .post(`/api/v1/hospitals/registration/${hospAMongoId}/submit`)
      .set('Authorization', `Bearer ${hospAToken}`);
    expect(submit.status).toBe(200);
    expect(submit.body.data.status).toBe('SUBMITTED');
  });

  it('enforces organization isolation (Hospital B cannot access Hospital A application or documents)', async () => {
    const regB = await request(app)
      .post('/api/v1/hospitals/register')
      .send(baseReg('BETA'));
    expect(regB.status).toBe(201);
    hospBToken = regB.body.data.accessToken;

    const crossStatus = await request(app)
      .get(`/api/v1/hospitals/registration/${hospAMongoId}/status`)
      .set('Authorization', `Bearer ${hospBToken}`);
    expect(crossStatus.status).toBe(404);

    const crossDoc = await request(app)
      .get(`/api/v1/hospital/documents/${hospBDocId}/download`)
      .set('Authorization', `Bearer ${hospBToken}`);
    expect(crossDoc.status).toBe(404);

    // Hospital cannot self-approve!
    const selfApprove = await request(app)
      .post(`/api/v1/admin/hospital-applications/${hospAMongoId}/approve`)
      .set('Authorization', `Bearer ${hospAToken}`);
    expect(selfApprove.status).toBe(403);
  });

  it('verifies mobile OTP with attempt limit and handles admin correction -> resubmit -> approve flow', async () => {
    // Seed a known hashed OTP for Hospital A user
    const userA = await UserModel.findOne({ email: 'hosp.alpha@example.com' });
    await VerificationTokenModel.create({
      userId: userA!._id,
      applicationId: hospAMongoId,
      channel: 'MOBILE',
      target: '9000002001',
      tokenHash: hashToken('654321'),
      expiresAt: new Date(Date.now() + 60_000),
      maxAttempts: 3,
      lastSentAt: new Date(),
    });

    const wrongOtp = await request(app)
      .post('/api/v1/hospitals/verify-mobile')
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({ otp: '111111' });
    expect(wrongOtp.status).toBe(400);

    const rightOtp = await request(app)
      .post('/api/v1/hospitals/verify-mobile')
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({ otp: '654321' });
    expect(rightOtp.status).toBe(200);

    // Admin requests correction
    const corr = await request(app)
      .post(`/api/v1/admin/hospital-applications/${hospAMongoId}/request-correction`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ note: 'Please clarify landmark address.', correctionFields: ['landmark'] });
    expect(corr.status).toBe(200);
    expect(corr.body.data.application.status).toBe('NEEDS_CORRECTION');

    // Hospital logs in -> redirected to status page
    const loginPending = await request(app)
      .post('/api/v1/hospital/auth/login')
      .send({ email: 'hosp.alpha@example.com', password: 'StrongHospital123' });
    expect(loginPending.status).toBe(200);
    expect(loginPending.body.data.redirectTo).toBe('/hospital/status');

    // Hospital resubmits
    const resub = await request(app)
      .post(`/api/v1/hospitals/registration/${hospAMongoId}/submit`)
      .set('Authorization', `Bearer ${hospAToken}`);
    expect(resub.status).toBe(200);

    // Admin approves -> Hospital now published in public directory!
    const approve = await request(app)
      .post(`/api/v1/admin/hospital-applications/${hospAMongoId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ note: 'Verified and approved.' });
    expect(approve.status).toBe(200);

    const pubList = await request(app).get('/api/v1/hospitals?city=Bhopal');
    expect(pubList.body.data.items.some((h: { id: string }) => h.id === hospAId)).toBe(true);

    // Login after approval -> redirects to dashboard
    const loginOk = await request(app)
      .post('/api/v1/hospital/auth/login')
      .send({ email: 'hosp.alpha@example.com', password: 'StrongHospital123' });
    expect(loginOk.status).toBe(200);
    expect(loginOk.body.data.redirectTo).toBe('/hospital/dashboard');
    expect(loginOk.body.data.application.applicationId).toBe(hospAAppId);

    // Dashboard metrics live
    const dash = await request(app)
      .get('/api/v1/hospital/dashboard')
      .set('Authorization', `Bearer ${loginOk.body.data.accessToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.applicationStatus).toBe('APPROVED');
  });

  it('supports staff invitation and rejects wrong password login', async () => {
    const badPw = await request(app)
      .post('/api/v1/hospital/auth/login')
      .send({ email: 'hosp.alpha@example.com', password: 'WrongPassword!' });
    expect(badPw.status).toBe(401);

    const invite = await request(app)
      .post('/api/v1/hospital/staff/invite')
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({ email: 'manager.alpha@example.com', role: 'HOSPITAL_MANAGER' });
    expect(invite.status).toBe(201);

    const staffList = await request(app)
      .get('/api/v1/hospital/staff')
      .set('Authorization', `Bearer ${hospAToken}`);
    expect(staffList.status).toBe(200);
    expect(staffList.body.data.invitations.length).toBe(1);
  });
});
