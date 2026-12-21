import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { hashPassword } from '../utils/password';
import { UserModel } from '../models/User.model';
import { HospitalModel } from '../models/Hospital.model';
import { DoctorModel } from '../models/Doctor.model';
import { SpecialtyModel } from '../models/Specialty.model';
import { TreatmentModel } from '../models/Treatment.model';
import { TreatmentCostRecordModel } from '../models/TreatmentCostRecord.model';
import { DiagnosticTestModel, DiagnosticCostRecordModel } from '../models/Diagnostic.model';
import { MedicineProductModel } from '../models/Medicine.model';
import { PharmacyPriceModel } from '../models/PharmacyPrice.model';
import { DataSourceModel } from '../models/DataSource.model';
import { MedicalBillModel, BillItemModel, BillFindingModel } from '../models/MedicalBill.model';
import { BudgetModel } from '../models/Budget.model';
import { ConversationModel } from '../models/Conversation.model';
import { MessageModel } from '../models/Message.model';
import { SavedItemModel } from '../models/SavedItem.model';
import { NotificationModel } from '../models/Notification.model';
import { AdminAuditLogModel } from '../models/AdminAuditLog.model';

const DEMO_TAG = 'BHOPAL_V1';
const DEMO_SOURCE_NAME = 'MedOnly Bhopal Demo Seed (Synthetic)';
const DEMO_DISCLAIMER =
  'DEMO DATA — Synthetic illustrative information. Not real healthcare provider or pricing information.';
const NOW_ISO = new Date().toISOString();

const BHOPAL_LOCALITIES = [
  { name: 'MP Nagar', pin: '462011', coords: [77.4344, 23.2313] as [number, number] },
  { name: 'Arera Colony', pin: '462016', coords: [77.4388, 23.2145] as [number, number] },
  { name: 'New Market', pin: '462003', coords: [77.3999, 23.2367] as [number, number] },
  { name: 'Kolar Road', pin: '462042', coords: [77.4191, 23.1758] as [number, number] },
  { name: 'BHEL', pin: '462022', coords: [77.4622, 23.2498] as [number, number] },
  { name: 'Shahpura', pin: '462039', coords: [77.4321, 23.1924] as [number, number] },
  { name: 'Hoshangabad Road', pin: '462026', coords: [77.4561, 23.1892] as [number, number] },
  { name: 'TT Nagar', pin: '462003', coords: [77.4052, 23.2349] as [number, number] },
  { name: 'Ayodhya Bypass', pin: '462041', coords: [77.4728, 23.2719] as [number, number] },
  { name: 'Bawadiya Kalan', pin: '462026', coords: [77.4422, 23.1765] as [number, number] },
  { name: 'Bittan Market', pin: '462016', coords: [77.4292, 23.2189] as [number, number] },
  { name: 'Govindpura', pin: '462023', coords: [77.4544, 23.2588] as [number, number] },
];

const demoProvenance = (sourceName = DEMO_SOURCE_NAME) => ({
  sourceName,
  sourceType: 'DEMO_SEED',
  sourceUrl: undefined,
  verificationStatus: 'DEMO_ILLUSTRATIVE' as const,
  lastVerifiedAt: null,
  lastUpdatedAt: NOW_ISO,
});

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run Bhopal demo seed in production!');
  }

  await connectDatabase();
  console.log('🌱 Seeding Bhopal, Madhya Pradesh synthetic demo database...');

  const demoPasswordHash = await hashPassword('DemoBhopal@2026');

  // --------------------------------------------------------------------------
  // 1. Specialties Taxonomy (10 balanced specialties)
  // --------------------------------------------------------------------------
  const specialtyDefs = [
    { code: 'GENERAL_MEDICINE', name: 'General Physician', description: 'Primary care, fever, lifestyle conditions, and initial navigation.', keywords: ['fever', 'cold', 'cough', 'fatigue', 'bp', 'diabetes'], displayOrder: 1 },
    { code: 'CARDIOLOGY', name: 'Cardiology', description: 'Heart, blood pressure, ECG, angiography, and vascular care.', keywords: ['heart', 'chest', 'palpitation', 'bp', 'ecg'], displayOrder: 2 },
    { code: 'ORTHOPEDICS', name: 'Orthopedics', description: 'Bones, joints, fractures, spine, and knee/hip procedures.', keywords: ['knee', 'joint', 'bone', 'back', 'fracture', 'ghutna'], displayOrder: 3 },
    { code: 'NEUROLOGY', name: 'Neurology', description: 'Headaches, migraine, nerves, seizures, and brain care.', keywords: ['headache', 'migraine', 'nerve', 'dizziness', 'sar dard'], displayOrder: 4 },
    { code: 'DERMATOLOGY', name: 'Dermatology', description: 'Skin, hair, allergy, rash, and nail concerns.', keywords: ['skin', 'rash', 'itching', 'allergy', 'hair'], displayOrder: 5 },
    { code: 'GASTROENTEROLOGY', name: 'Gastroenterology', description: 'Stomach, liver, acidity, endoscopy, and digestive health.', keywords: ['stomach', 'acidity', 'liver', 'pet dard', 'digestion'], displayOrder: 6 },
    { code: 'GYNECOLOGY', name: 'Gynecology', description: 'Women’s health, maternity, and preventive screening.', keywords: ['women', 'pregnancy', 'period', 'maternity'], displayOrder: 7 },
    { code: 'OPHTHALMOLOGY', name: 'Ophthalmology', description: 'Eye exams, cataract, vision correction, and retina care.', keywords: ['eye', 'vision', 'cataract', 'aankh'], displayOrder: 8 },
    { code: 'PEDIATRICS', name: 'Pediatrics', description: 'Infant, child, and adolescent preventive and acute care.', keywords: ['child', 'baby', 'kid', 'vaccination'], displayOrder: 9 },
    { code: 'ENT', name: 'ENT', description: 'Ear, nose, throat, sinus, and hearing concerns.', keywords: ['ear', 'nose', 'throat', 'sinus', 'gala'], displayOrder: 10 },
  ];

  for (const s of specialtyDefs) {
    await SpecialtyModel.findOneAndUpdate(
      { code: s.code },
      { $set: { ...s, isActive: true } },
      { upsert: true, new: true },
    );
  }

  // --------------------------------------------------------------------------
  // 2. Bhopal-Only Synthetic Patients (12 patients across localities)
  // --------------------------------------------------------------------------
  const patientDefs = [
    { idx: 1, name: 'Aarav Verma', email: 'demo.bhopal.01@example.com', phone: '9000001001', loc: BHOPAL_LOCALITIES[0], gender: 'MALE' as const, active: true, days: 2 },
    { idx: 2, name: 'Ananya Tiwari', email: 'demo.bhopal.02@example.com', phone: '9000001002', loc: BHOPAL_LOCALITIES[1], gender: 'FEMALE' as const, active: true, days: 3 },
    { idx: 3, name: 'Rohan Dubey', email: 'demo.bhopal.03@example.com', phone: '9000001003', loc: BHOPAL_LOCALITIES[2], gender: 'MALE' as const, active: true, days: 4 },
    { idx: 4, name: 'Priya Saxena', email: 'demo.bhopal.04@example.com', phone: '9000001004', loc: BHOPAL_LOCALITIES[3], gender: 'FEMALE' as const, active: true, days: 5 },
    { idx: 5, name: 'Vikram Chouhan', email: 'demo.bhopal.05@example.com', phone: '9000001005', loc: BHOPAL_LOCALITIES[4], gender: 'MALE' as const, active: true, days: 6 },
    { idx: 6, name: 'Neha Joshi', email: 'demo.bhopal.06@example.com', phone: '9000001006', loc: BHOPAL_LOCALITIES[5], gender: 'FEMALE' as const, active: true, days: 7 },
    { idx: 7, name: 'Karan Malviya', email: 'demo.bhopal.07@example.com', phone: '9000001007', loc: BHOPAL_LOCALITIES[6], gender: 'MALE' as const, active: true, days: 9 },
    { idx: 8, name: 'Sneha Patel', email: 'demo.bhopal.08@example.com', phone: '9000001008', loc: BHOPAL_LOCALITIES[7], gender: 'FEMALE' as const, active: true, days: 10 },
    { idx: 9, name: 'Siddharth Mishra', email: 'demo.bhopal.09@example.com', phone: '9000001009', loc: BHOPAL_LOCALITIES[8], gender: 'MALE' as const, active: true, days: 11 },
    { idx: 10, name: 'Pooja Shrivastava', email: 'demo.bhopal.10@example.com', phone: '9000001010', loc: BHOPAL_LOCALITIES[9], gender: 'FEMALE' as const, active: true, days: 12 },
    { idx: 11, name: 'Aditya Rathore', email: 'demo.bhopal.11@example.com', phone: '9000001011', loc: BHOPAL_LOCALITIES[10], gender: 'MALE' as const, active: false, days: 13 },
    { idx: 12, name: 'Kavita Soni', email: 'demo.bhopal.12@example.com', phone: '9000001012', loc: BHOPAL_LOCALITIES[11], gender: 'FEMALE' as const, active: true, days: 1 },
  ];

  const patients: Array<mongoose.Document & { _id: mongoose.Types.ObjectId; fullName: string; email: string }> = [];
  for (const p of patientDefs) {
    const doc = await UserModel.findOneAndUpdate(
      { email: p.email },
      {
        $set: {
          fullName: p.name,
          phone: p.phone,
          role: 'PATIENT',
          gender: p.gender,
          address: `Demo Residence ${p.idx}, ${p.loc.name} (Synthetic Demo Address)`,
          city: 'Bhopal',
          state: 'Madhya Pradesh',
          pincode: p.loc.pin,
          isEmailVerified: true,
          isPhoneVerified: false,
          isActive: p.active,
        },
        $setOnInsert: {
          passwordHash: demoPasswordHash,
          createdAt: daysAgo(p.days),
        },
      },
      { upsert: true, new: true },
    );
    patients.push(doc as unknown as mongoose.Document & { _id: mongoose.Types.ObjectId; fullName: string; email: string });
  }

  // --------------------------------------------------------------------------
  // 3. Bhopal-Only Demo Hospitals (10 fictional hospitals)
  // --------------------------------------------------------------------------
  const hospitalDefs = [
    { name: 'MedOnly Demo Hospital — MP Nagar', type: 'PRIVATE' as const, loc: BHOPAL_LOCALITIES[0], specialties: ['Cardiology', 'Orthopedics', 'General Physician', 'Neurology'], facilities: ['24x7 Emergency', 'ICU', 'MRI', 'Pharmacy', 'Cashless Desk'], emergency: true },
    { name: 'GreenCare Demo Centre — Arera Colony', type: 'PRIVATE' as const, loc: BHOPAL_LOCALITIES[1], specialties: ['Gynecology', 'Pediatrics', 'Dermatology', 'General Physician'], facilities: ['OPD', 'Lab', 'Ultrasound', 'Pharmacy'], emergency: false },
    { name: 'CityHealth Demo Hospital — Kolar Road', type: 'PRIVATE' as const, loc: BHOPAL_LOCALITIES[3], specialties: ['Orthopedics', 'General Physician', 'ENT', 'Gastroenterology'], facilities: ['24x7 Emergency', 'CT Scan', 'X-Ray', 'OT'], emergency: true },
    { name: 'Sunrise Demo Medical Centre — Shahpura', type: 'TRUST_CHARITABLE' as const, loc: BHOPAL_LOCALITIES[5], specialties: ['Ophthalmology', 'General Physician', 'Pediatrics'], facilities: ['Daycare Surgery', 'Optical Lab', 'Pharmacy'], emergency: false },
    { name: 'LifeBridge Demo Hospital — TT Nagar', type: 'GOVERNMENT' as const, loc: BHOPAL_LOCALITIES[7], specialties: ['Cardiology', 'Neurology', 'General Physician', 'Orthopedics', 'ENT'], facilities: ['24x7 Emergency', 'ICU', 'Blood Bank', 'MRI', 'CT Scan'], emergency: true },
    { name: 'Aarogya Demo Centre — BHEL', type: 'GOVERNMENT' as const, loc: BHOPAL_LOCALITIES[4], specialties: ['General Physician', 'Orthopedics', 'Gynecology', 'Pediatrics'], facilities: ['24x7 Emergency', 'X-Ray', 'Lab', 'Pharmacy'], emergency: true },
    { name: 'WellSpring Demo Hospital — New Market', type: 'PRIVATE' as const, loc: BHOPAL_LOCALITIES[2], specialties: ['Dermatology', 'Ophthalmology', 'ENT', 'Gastroenterology'], facilities: ['OPD', 'Endoscopy', 'Pharmacy'], emergency: false },
    { name: 'PrimeCare Demo Centre — Hoshangabad Road', type: 'PRIVATE' as const, loc: BHOPAL_LOCALITIES[6], specialties: ['Cardiology', 'Gastroenterology', 'Neurology', 'Orthopedics'], facilities: ['24x7 Emergency', 'Cath Lab', 'ICU', 'CT Scan'], emergency: true },
    { name: 'HealthFirst Demo Hospital — Bawadiya Kalan', type: 'CLINIC' as const, loc: BHOPAL_LOCALITIES[9], specialties: ['General Physician', 'Pediatrics', 'Dermatology'], facilities: ['OPD', 'Sample Collection', 'Vaccination'], emergency: false },
    { name: 'Unity Demo Medical Centre — Ayodhya Bypass', type: 'TRUST_CHARITABLE' as const, loc: BHOPAL_LOCALITIES[8], specialties: ['Orthopedics', 'Gynecology', 'General Physician', 'Ophthalmology'], facilities: ['24x7 Emergency', 'Dialysis', 'X-Ray', 'Lab'], emergency: true },
  ];

  const hospitals: Array<mongoose.Document & { _id: mongoose.Types.ObjectId; name: string; locality?: string }> = [];
  for (const h of hospitalDefs) {
    const doc = await HospitalModel.findOneAndUpdate(
      { name: h.name },
      {
        $set: {
          hospitalType: h.type,
          address: `Fictional Demo Plot, ${h.loc.name}, Bhopal, MP (DEMO DATA — not a real hospital)`,
          locality: h.loc.name,
          city: 'Bhopal',
          state: 'Madhya Pradesh',
          pincode: h.loc.pin,
          location: { type: 'Point', coordinates: h.loc.coords },
          longitude: h.loc.coords[0],
          latitude: h.loc.coords[1],
          geolocationMetadata: {
            source: 'SYNTHETIC_DEMO',
            verified: false,
            accuracyMeters: null,
            pendingReview: false,
            updatedAt: new Date(),
          },
          specialties: h.specialties,
          facilities: h.facilities,
          emergencyAvailable: h.emergency,
          phone: '0755-0000-000',
          website: 'https://example.com/medonly-demo-bhopal',
          verifiedRating: null,
          provenance: demoProvenance(),
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );
    hospitals.push(doc as unknown as mongoose.Document & { _id: mongoose.Types.ObjectId; name: string; locality?: string });
  }

  // --------------------------------------------------------------------------
  // 4. Bhopal-Only Demo Doctors (20 synthetic doctors linked to Bhopal hospitals)
  // --------------------------------------------------------------------------
  const doctorDefs = [
    { name: 'Dr. Demo Rajeev Kulkarni', specialty: 'Cardiology', fee: 700, exp: 14, qual: ['MBBS (Demo)', 'MD (Demo)', 'DM Cardiology (Demo)'], hIdx: 0 },
    { name: 'Dr. Demo Meenakshi Joshi', specialty: 'Cardiology', fee: 500, exp: 11, qual: ['MBBS (Demo)', 'DM Cardiology (Demo)'], hIdx: 4 },
    { name: 'Dr. Demo Sanjay Tiwari', specialty: 'Orthopedics', fee: 600, exp: 16, qual: ['MBBS (Demo)', 'MS Ortho (Demo)'], hIdx: 0 },
    { name: 'Dr. Demo Neha Agarwal', specialty: 'Orthopedics', fee: 550, exp: 9, qual: ['MBBS (Demo)', 'MS Ortho (Demo)'], hIdx: 2 },
    { name: 'Dr. Demo Arun Sharma', specialty: 'General Physician', fee: 350, exp: 12, qual: ['MBBS (Demo)', 'MD Medicine (Demo)'], hIdx: 0 },
    { name: 'Dr. Demo Sunita Verma', specialty: 'General Physician', fee: 200, exp: 8, qual: ['MBBS (Demo)'], hIdx: 5 },
    { name: 'Dr. Demo Prakash Dubey', specialty: 'Neurology', fee: 800, exp: 15, qual: ['MBBS (Demo)', 'DM Neurology (Demo)'], hIdx: 7 },
    { name: 'Dr. Demo Ritu Saxena', specialty: 'Neurology', fee: 650, exp: 10, qual: ['MBBS (Demo)', 'MD Medicine (Demo)'], hIdx: 4 },
    { name: 'Dr. Demo Kunal Gupta', specialty: 'Dermatology', fee: 500, exp: 7, qual: ['MBBS (Demo)', 'MD Derm (Demo)'], hIdx: 6 },
    { name: 'Dr. Demo Pooja Deshmukh', specialty: 'Dermatology', fee: 450, exp: 6, qual: ['MBBS (Demo)', 'DDVL (Demo)'], hIdx: 1 },
    { name: 'Dr. Demo Rajesh Mishra', specialty: 'Gastroenterology', fee: 700, exp: 13, qual: ['MBBS (Demo)', 'DM Gastro (Demo)'], hIdx: 7 },
    { name: 'Dr. Demo Alka Jain', specialty: 'Gastroenterology', fee: 600, exp: 9, qual: ['MBBS (Demo)', 'MD (Demo)'], hIdx: 2 },
    { name: 'Dr. Demo Kavita Pandey', specialty: 'Gynecology', fee: 550, exp: 12, qual: ['MBBS (Demo)', 'MS OBG (Demo)'], hIdx: 1 },
    { name: 'Dr. Demo Rekha Chouhan', specialty: 'Gynecology', fee: 300, exp: 10, qual: ['MBBS (Demo)', 'DGO (Demo)'], hIdx: 5 },
    { name: 'Dr. Demo Deepak Soni', specialty: 'Ophthalmology', fee: 400, exp: 11, qual: ['MBBS (Demo)', 'MS Ophthal (Demo)'], hIdx: 3 },
    { name: 'Dr. Demo Anjali Shrivastava', specialty: 'Ophthalmology', fee: 450, exp: 8, qual: ['MBBS (Demo)', 'MS Ophthal (Demo)'], hIdx: 6 },
    { name: 'Dr. Demo Vivek Rathore', specialty: 'Pediatrics', fee: 400, exp: 9, qual: ['MBBS (Demo)', 'MD Pediatrics (Demo)'], hIdx: 1 },
    { name: 'Dr. Demo Seema Patel', specialty: 'Pediatrics', fee: 350, exp: 7, qual: ['MBBS (Demo)', 'DCH (Demo)'], hIdx: 8 },
    { name: 'Dr. Demo Manish Bhargava', specialty: 'ENT', fee: 450, exp: 10, qual: ['MBBS (Demo)', 'MS ENT (Demo)'], hIdx: 2 },
    { name: 'Dr. Demo Swati Malviya', specialty: 'ENT', fee: 500, exp: 8, qual: ['MBBS (Demo)', 'MS ENT (Demo)'], hIdx: 9 },
  ];

  const doctors: Array<mongoose.Document & { _id: mongoose.Types.ObjectId; fullName: string }> = [];
  for (const d of doctorDefs) {
    const hospital = hospitals[d.hIdx];
    const doc = await DoctorModel.findOneAndUpdate(
      { fullName: d.name },
      {
        $set: {
          specialty: d.specialty,
          qualifications: d.qual,
          experienceYears: d.exp,
          hospitalIds: [hospital._id],
          consultationAddress: `OPD Wing (Demo), ${hospital.locality}, Bhopal, MP`,
          city: 'Bhopal',
          state: 'Madhya Pradesh',
          consultationType: ['IN_PERSON', 'TELECONSULT'],
          languages: ['English', 'Hindi'],
          consultationFee: d.fee,
          registrationNumber: `DEMO-MP-${1000 + d.hIdx}`,
          provenance: demoProvenance(),
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );
    doctors.push(doc as unknown as mongoose.Document & { _id: mongoose.Types.ObjectId; fullName: string });
  }

  // --------------------------------------------------------------------------
  // 5. Treatment Catalog (8 core treatments) & Bhopal Pricing (32 records)
  // --------------------------------------------------------------------------
  const treatmentDefs = [
    { code: 'CATARACT_SURGERY', name: 'Cataract Surgery (Phaco)', category: 'Ophthalmology', specialty: 'Ophthalmology', description: 'Daycare cataract lens replacement procedure (synthetic demo catalog).' },
    { code: 'KNEE_REPLACEMENT', name: 'Knee Replacement (Single Knee)', category: 'Orthopedics', specialty: 'Orthopedics', description: 'Total knee arthroplasty procedure (synthetic demo catalog).' },
    { code: 'APPENDECTOMY', name: 'Appendectomy (Laparoscopic)', category: 'General Surgery', specialty: 'Gastroenterology', description: 'Minimally invasive appendix removal (synthetic demo catalog).' },
    { code: 'GALLBLADDER_REMOVAL', name: 'Gallbladder Removal (Laparoscopic)', category: 'General Surgery', specialty: 'Gastroenterology', description: 'Cholecystectomy procedure (synthetic demo catalog).' },
    { code: 'ANGIOPLASTY', name: 'Coronary Angioplasty (Single Stent)', category: 'Cardiology', specialty: 'Cardiology', description: 'Interventional cardiology stenting procedure (synthetic demo catalog).' },
    { code: 'NORMAL_DELIVERY', name: 'Normal Delivery Package', category: 'Gynecology', specialty: 'Gynecology', description: 'Standard maternity delivery package (synthetic demo catalog).' },
    { code: 'TONSILLECTOMY', name: 'Tonsillectomy', category: 'ENT', specialty: 'ENT', description: 'Surgical removal of tonsils (synthetic demo catalog).' },
    { code: 'HEALTH_CHECKUP_BASIC', name: 'Comprehensive Health Checkup', category: 'Preventive', specialty: 'General Physician', description: 'Routine screening and consultation bundle (synthetic demo catalog).' },
  ];

  const treatments: Array<mongoose.Document & { _id: mongoose.Types.ObjectId; code: string; name: string }> = [];
  for (const t of treatmentDefs) {
    const doc = await TreatmentModel.findOneAndUpdate(
      { code: t.code },
      { $set: { ...t, typicalComponents: ['DOCTOR_FEES', 'HOSPITAL_CHARGES', 'ROOM_CHARGES', 'MEDICINES', 'DIAGNOSTIC_TESTS'], isActive: true } },
      { upsert: true, new: true },
    );
    treatments.push(doc as unknown as mongoose.Document & { _id: mongoose.Types.ObjectId; code: string; name: string });
  }

  const roomCats = ['GENERAL_WARD', 'SHARED_ROOM', 'PRIVATE_ROOM', 'DELUXE_ROOM'] as const;
  const priceBases: Record<string, [number, number]> = {
    CATARACT_SURGERY: [18000, 32000],
    KNEE_REPLACEMENT: [145000, 225000],
    APPENDECTOMY: [32000, 58000],
    GALLBLADDER_REMOVAL: [38000, 66000],
    ANGIOPLASTY: [110000, 185000],
    NORMAL_DELIVERY: [22000, 48000],
    TONSILLECTOMY: [20000, 38000],
    HEALTH_CHECKUP_BASIC: [1800, 4200],
  };

  for (let i = 0; i < 32; i++) {
    const tr = treatments[i % treatments.length];
    const h = hospitals[i % hospitals.length];
    const room = roomCats[i % roomCats.length];
    const mult = room === 'GENERAL_WARD' ? 0.85 : room === 'SHARED_ROOM' ? 1 : room === 'PRIVATE_ROOM' ? 1.2 : 1.38;
    const [bMin, bMax] = priceBases[tr.code];
    const minCost = Math.round((bMin * mult) / 100) * 100;
    const maxCost = Math.round((bMax * mult) / 100) * 100;

    await TreatmentCostRecordModel.findOneAndUpdate(
      { treatmentId: tr._id, hospitalId: h._id, roomCategory: room, city: 'Bhopal' },
      {
        $set: {
          state: 'Madhya Pradesh',
          currency: 'INR',
          minimumCost: minCost,
          maximumCost: maxCost,
          pricingType: 'DEMO_ILLUSTRATIVE',
          costComponents: [
            { name: 'DOCTOR_FEES', label: 'Doctor / Surgeon Fees (Demo)', minimumAmount: Math.round(minCost * 0.25), maximumAmount: Math.round(maxCost * 0.25), quantity: 1, mandatory: true },
            { name: 'ROOM_CHARGES', label: `${room.replace(/_/g, ' ')} Charges (Demo)`, minimumAmount: Math.round(minCost * 0.22), maximumAmount: Math.round(maxCost * 0.22), quantity: 1, mandatory: true },
            { name: 'PROCEDURE_CHARGES', label: 'Procedure / OT Charges (Demo)', minimumAmount: Math.round(minCost * 0.35), maximumAmount: Math.round(maxCost * 0.35), quantity: 1, mandatory: true },
            { name: 'MEDICINES', label: 'Medicines & Consumables (Demo)', minimumAmount: Math.round(minCost * 0.18), maximumAmount: Math.round(maxCost * 0.18), quantity: 1, mandatory: true },
          ],
          excludedComponents: [DEMO_DISCLAIMER, 'Post-discharge medicines', 'Additional complications'],
          effectiveFrom: daysAgo(30),
          provenance: demoProvenance(),
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );
  }

  // Diagnostic tests & Bhopal costs
  const diagDefs = [
    { code: 'MRI_BRAIN', name: 'MRI Brain (Plain)', category: 'Imaging', description: 'Non-contrast MRI scan of the brain (demo).' },
    { code: 'CT_CHEST', name: 'CT Scan Chest', category: 'Imaging', description: 'Computed tomography scan of the chest (demo).' },
    { code: 'CBC_PANEL', name: 'Complete Blood Count (CBC)', category: 'Laboratory', description: 'Standard blood cell count panel (demo).' },
    { code: 'HBA1C', name: 'HbA1c (Diabetes Marker)', category: 'Laboratory', description: 'Average 3-month blood sugar test (demo).' },
  ];
  for (const dt of diagDefs) {
    const testDoc = await DiagnosticTestModel.findOneAndUpdate(
      { code: dt.code },
      { $set: { ...dt, isActive: true } },
      { upsert: true, new: true },
    );
    await DiagnosticCostRecordModel.findOneAndUpdate(
      { diagnosticTestId: testDoc._id, providerName: hospitals[0].name, city: 'Bhopal' },
      {
        $set: {
          hospitalId: hospitals[0]._id,
          minimumPrice: dt.category === 'Imaging' ? 3500 : 350,
          maximumPrice: dt.category === 'Imaging' ? 7200 : 750,
          currency: 'INR',
          pricingType: 'DEMO_ILLUSTRATIVE',
          provenance: demoProvenance(),
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );
  }

  // --------------------------------------------------------------------------
  // 6. Bhopal Pharmacy Providers (5) + Medicines (20) + Price Listings (30+)
  // --------------------------------------------------------------------------
  const pharmacyDefs = [
    { name: '[DEMO] Bhopal Jan Aushadhi Demo — MP Nagar', loc: 'MP Nagar' },
    { name: '[DEMO] GreenMed Demo Pharmacy — Arera Colony', loc: 'Arera Colony' },
    { name: '[DEMO] Kolar Care Demo Pharmacy — Kolar Road', loc: 'Kolar Road' },
    { name: '[DEMO] Shahpura Wellness Demo Pharmacy — Shahpura', loc: 'Shahpura' },
    { name: '[DEMO] TT Nagar Health Demo Pharmacy — TT Nagar', loc: 'TT Nagar' },
  ];

  for (const ph of pharmacyDefs) {
    await DataSourceModel.findOneAndUpdate(
      { name: ph.name },
      {
        $set: {
          sourceType: 'PHARMACY_PRICE_FEED',
          url: 'https://example.com/demo-pharmacy-bhopal',
          dataCategories: ['medicines', 'pharmacy-pricing'],
          licensingNotes: `${DEMO_DISCLAIMER} Locality: ${ph.loc}, Bhopal, Madhya Pradesh.`,
          updateFrequency: 'MANUAL',
          status: 'ACTIVE',
        },
      },
      { upsert: true, new: true },
    );
  }

  const medicineBases = [
    { id: 'MED-BH-01', brand: 'DemoParacet 500', generic: 'Paracetamol', ing: 'Paracetamol', str: '500', unit: 'mg', price: 24, form: 'Tablet' },
    { id: 'MED-BH-02', brand: 'DemoAzithro 500', generic: 'Azithromycin', ing: 'Azithromycin', str: '500', unit: 'mg', price: 118, form: 'Tablet' },
    { id: 'MED-BH-03', brand: 'DemoPanto 40', generic: 'Pantoprazole', ing: 'Pantoprazole', str: '40', unit: 'mg', price: 96, form: 'Tablet' },
    { id: 'MED-BH-04', brand: 'DemoMetform 500', generic: 'Metformin', ing: 'Metformin', str: '500', unit: 'mg', price: 42, form: 'Tablet' },
    { id: 'MED-BH-05', brand: 'DemoAmlo 5', generic: 'Amlodipine', ing: 'Amlodipine', str: '5', unit: 'mg', price: 54, form: 'Tablet' },
    { id: 'MED-BH-06', brand: 'DemoAtorva 10', generic: 'Atorvastatin', ing: 'Atorvastatin', str: '10', unit: 'mg', price: 88, form: 'Tablet' },
    { id: 'MED-BH-07', brand: 'DemoCetiri 10', generic: 'Cetirizine', ing: 'Cetirizine', str: '10', unit: 'mg', price: 22, form: 'Tablet' },
    { id: 'MED-BH-08', brand: 'DemoMontel 10', generic: 'Montelukast', ing: 'Montelukast', str: '10', unit: 'mg', price: 135, form: 'Tablet' },
    { id: 'MED-BH-09', brand: 'DemoOmepra 20', generic: 'Omeprazole', ing: 'Omeprazole', str: '20', unit: 'mg', price: 48, form: 'Capsule' },
    { id: 'MED-BH-10', brand: 'DemoAmox 500', generic: 'Amoxicillin', ing: 'Amoxicillin', str: '500', unit: 'mg', price: 78, form: 'Capsule' },
    { id: 'MED-BH-11', brand: 'DemoLosar 50', generic: 'Losartan', ing: 'Losartan', str: '50', unit: 'mg', price: 64, form: 'Tablet' },
    { id: 'MED-BH-12', brand: 'DemoVitD 60K', generic: 'Cholecalciferol', ing: 'Cholecalciferol', str: '60000', unit: 'IU', price: 112, form: 'Capsule' },
    { id: 'MED-BH-13', brand: 'DemoIronFolic', generic: 'Ferrous Ascorbate', ing: 'Ferrous Ascorbate', str: '100', unit: 'mg', price: 95, form: 'Tablet' },
    { id: 'MED-BH-14', brand: 'DemoIbupro 400', generic: 'Ibuprofen', ing: 'Ibuprofen', str: '400', unit: 'mg', price: 28, form: 'Tablet' },
    { id: 'MED-BH-15', brand: 'DemoLevo 50', generic: 'Levothyroxine', ing: 'Levothyroxine', str: '50', unit: 'mcg', price: 82, form: 'Tablet' },
    { id: 'MED-BH-16', brand: 'DemoTelmi 40', generic: 'Telmisartan', ing: 'Telmisartan', str: '40', unit: 'mg', price: 76, form: 'Tablet' },
    { id: 'MED-BH-17', brand: 'DemoGlim 1', generic: 'Glimepiride', ing: 'Glimepiride', str: '1', unit: 'mg', price: 58, form: 'Tablet' },
    { id: 'MED-BH-18', brand: 'DemoClopi 75', generic: 'Clopidogrel', ing: 'Clopidogrel', str: '75', unit: 'mg', price: 92, form: 'Tablet' },
    { id: 'MED-BH-19', brand: 'DemoFexo 120', generic: 'Fexofenadine', ing: 'Fexofenadine', str: '120', unit: 'mg', price: 124, form: 'Tablet' },
    { id: 'MED-BH-20', brand: 'DemoORS Pack', generic: 'Oral Rehydration Salts', ing: 'Sodium Chloride + Glucose', str: '21.8', unit: 'g', price: 21, form: 'Powder' },
  ];

  // Upsert 20 primary entries + 10 generic equivalent entries = 30 price listings across Bhopal demo pharmacies
  const medicineCategories: Record<string, string> = {
    Paracetamol: 'Pain & Fever',
    Ibuprofen: 'Pain & Fever',
    Azithromycin: 'Antibiotics',
    Amoxicillin: 'Antibiotics',
    Pantoprazole: 'Digestive Health',
    Omeprazole: 'Digestive Health',
    Metformin: 'Diabetes',
    Glimepiride: 'Diabetes',
    Amlodipine: 'Cardiac & BP',
    Atorvastatin: 'Cardiac & BP',
    Losartan: 'Cardiac & BP',
    Telmisartan: 'Cardiac & BP',
    Clopidogrel: 'Cardiac & BP',
    Cetirizine: 'Allergy & Respiratory',
    Montelukast: 'Allergy & Respiratory',
    Fexofenadine: 'Allergy & Respiratory',
    Cholecalciferol: 'Vitamins & Supplements',
    'Ferrous Ascorbate': 'Vitamins & Supplements',
    'Oral Rehydration Salts': 'Vitamins & Supplements',
    Levothyroxine: 'Thyroid',
  };

  for (let i = 0; i < medicineBases.length; i++) {
    const m = medicineBases[i];
    const ph = pharmacyDefs[i % pharmacyDefs.length];
    const category = medicineCategories[m.generic] ?? 'General Medicine';
    const isNti = m.generic.toLowerCase() === 'levothyroxine';
    const isCombo = m.ing.includes('+');
    const now = new Date();
    const primaryDoc = await MedicineProductModel.findOneAndUpdate(
      { medicineId: m.id, brandName: m.brand },
      {
        $set: {
          name: m.brand,
          genericName: m.generic,
          isGeneric: false,
          category,
          description: `${m.generic} ${m.str} ${m.unit} ${m.form} (Oral, IMMEDIATE release) — synthetic demonstration record.`,
          activeIngredients: [{ name: m.ing, strength: m.str, unit: m.unit }],
          dosageForm: m.form,
          route: 'Oral',
          releaseType: 'IMMEDIATE',
          isCombination: isCombo,
          narrowTherapeuticIndex: isNti,
          packSize: 10,
          packUnit: m.form === 'Powder' ? 'sachet' : m.form.toLowerCase(),
          manufacturer: 'MedOnly Demo Pharma Labs (Synthetic)',
          regulatoryStatus: 'DEMO_ONLY',
          price: m.price,
          currency: 'INR',
          pharmacyProvider: `${ph.name} (Bhopal)`,
          inStock: null,
          dataSource: `${ph.name} — Bhopal (DEMO)`,
          isDemo: true,
          lastUpdatedAt: now,
          provenance: demoProvenance(`${ph.name} — Bhopal`),
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    // Seed synthetic demo PharmacyPrice record (explicitly isDemo: true, isVerified: false)
    await PharmacyPriceModel.findOneAndUpdate(
      { medicineId: primaryDoc._id, pharmacyName: ph.name, packSize: 10 },
      {
        $set: {
          mrp: m.price,
          sellingPrice: m.price,
          packSize: 10,
          packUnit: m.form === 'Powder' ? 'sachet' : m.form.toLowerCase(),
          currency: 'INR',
          availability: 'UNAVAILABLE',
          source: `${ph.name} — ILLUSTRATIVE DEMO`,
          purchaseUrl: null,
          isVerified: false,
          isDemo: true,
          isActive: true,
          lastUpdatedAt: now,
        },
      },
      { upsert: true, new: true },
    );

    if (i < 10) {
      const altPh = pharmacyDefs[(i + 1) % pharmacyDefs.length];
      const genPrice = Math.max(8, Math.round(m.price * 0.45));
      const genDoc = await MedicineProductModel.findOneAndUpdate(
        { medicineId: `${m.id}-GEN`, brandName: `${m.generic} Generic (Demo)` },
        {
          $set: {
            name: `${m.generic} Generic (Demo)`,
            genericName: m.generic,
            isGeneric: true,
            category,
            description: `Generic ${m.generic} ${m.str} ${m.unit} ${m.form} (Oral, IMMEDIATE release) — synthetic demonstration record.`,
            activeIngredients: [{ name: m.ing, strength: m.str, unit: m.unit }],
            dosageForm: m.form,
            route: 'Oral',
            releaseType: 'IMMEDIATE',
            isCombination: isCombo,
            narrowTherapeuticIndex: isNti,
            packSize: 10,
            packUnit: m.form === 'Powder' ? 'sachet' : m.form.toLowerCase(),
            manufacturer: 'JanDemo Generics Bhopal (Synthetic)',
            regulatoryStatus: 'DEMO_ONLY',
            price: genPrice,
            currency: 'INR',
            pharmacyProvider: `${altPh.name} (Bhopal)`,
            inStock: null,
            dataSource: `${altPh.name} — Bhopal (DEMO)`,
            isDemo: true,
            lastUpdatedAt: now,
            provenance: demoProvenance(`${altPh.name} — Bhopal`),
            isActive: true,
          },
        },
        { upsert: true, new: true },
      );

      await PharmacyPriceModel.findOneAndUpdate(
        { medicineId: genDoc._id, pharmacyName: altPh.name, packSize: 10 },
        {
          $set: {
            mrp: m.price,
            sellingPrice: genPrice,
            packSize: 10,
            packUnit: m.form === 'Powder' ? 'sachet' : m.form.toLowerCase(),
            currency: 'INR',
            availability: 'UNAVAILABLE',
            source: `${altPh.name} — ILLUSTRATIVE DEMO`,
            purchaseUrl: null,
            isVerified: false,
            isDemo: true,
            isActive: true,
            lastUpdatedAt: now,
          },
        },
        { upsert: true, new: true },
      );
    }
  }

  // --------------------------------------------------------------------------
  // 7. Synthetic Bhopal Medical Bills (10 scenarios)
  // --------------------------------------------------------------------------
  const billScenarios = [
    { key: '01-normal', title: 'DEMO-BHOPAL-01-Normal-Bill.pdf', status: 'ANALYSIS_COMPLETED' as const, sub: 4500, tax: 0, disc: 0, total: 4500, note: 'Normal analyzed bill scenario.' },
    { key: '02-discounted', title: 'DEMO-BHOPAL-02-Discounted-Bill.pdf', status: 'ANALYSIS_COMPLETED' as const, sub: 12000, tax: 0, disc: 1500, total: 10500, note: 'Hospital discount applied scenario.' },
    { key: '03-tax-inclusive', title: 'DEMO-BHOPAL-03-Tax-Inclusive.pdf', status: 'ANALYSIS_COMPLETED' as const, sub: 10000, tax: 1200, disc: 0, total: 11200, note: 'Tax-inclusive billing scenario.' },
    { key: '04-duplicate', title: 'DEMO-BHOPAL-04-Possible-Duplicate.pdf', status: 'ANALYSIS_COMPLETED' as const, sub: 6800, tax: 0, disc: 0, total: 6800, note: 'Contains repeated lab panel requiring human review.' },
    { key: '05-unusual', title: 'DEMO-BHOPAL-05-Unusual-Charge.pdf', status: 'ANALYSIS_COMPLETED' as const, sub: 18500, tax: 0, disc: 0, total: 18500, note: 'Contains elevated consumable quantity flagged for review.' },
    { key: '06-low-ocr', title: 'DEMO-BHOPAL-06-Low-Confidence-OCR.jpg', status: 'OCR_COMPLETED' as const, sub: 3200, tax: 0, disc: 0, total: 3200, note: 'Low-confidence scanned receipt requiring manual verification.' },
    { key: '07-missing-info', title: 'DEMO-BHOPAL-07-Missing-Invoice-Info.pdf', status: 'EXTRACTION_COMPLETED' as const, sub: 2400, tax: null, disc: null, total: 2400, note: 'Invoice date/number missing from synthetic upload.' },
    { key: '08-mismatch', title: 'DEMO-BHOPAL-08-Arithmetic-Mismatch.pdf', status: 'ANALYSIS_COMPLETED' as const, sub: 9000, tax: 0, disc: 0, total: 9850, note: 'Printed total does not match sum of line items.' },
    { key: '09-unclassified', title: 'DEMO-BHOPAL-09-Unclassified-Charges.pdf', status: 'ANALYSIS_COMPLETED' as const, sub: 5600, tax: 0, disc: 0, total: 5600, note: 'Contains unclassified miscellaneous entries.' },
    { key: '10-failed-ocr', title: 'DEMO-BHOPAL-10-Failed-OCR-Retry.pdf', status: 'FAILED' as const, sub: null, tax: null, disc: null, total: null, note: 'Simulated OCR timeout for safe admin retry testing.' },
  ];

  for (let i = 0; i < billScenarios.length; i++) {
    const b = billScenarios[i];
    const patient = patients[i % patients.length];
    const hospital = hospitals[i % hospitals.length];
    const storageKey = `demo/bhopal/${b.key}`;
    const bill = await MedicalBillModel.findOneAndUpdate(
      { storageKey },
      {
        $set: {
          userId: patient._id,
          hospitalId: hospital._id,
          originalFileName: b.title,
          fileType: b.title.endsWith('.jpg') ? 'image/jpeg' : 'application/pdf',
          fileSize: 120000 + i * 15000,
          billNumber: i === 6 ? null : `DEMO-BPL-${202600 + i}`,
          invoiceDate: i === 6 ? null : daysAgo(i + 1).toISOString().slice(0, 10),
          patientName: patient.fullName,
          hospitalName: hospital.name,
          currency: 'INR',
          printedSubtotal: b.sub,
          printedTax: b.tax,
          printedDiscount: b.disc,
          printedTotal: b.total,
          processingStatus: b.status,
          ocrProviderUsed: 'DEMO_SYNTHETIC',
          processingError: b.status === 'FAILED' ? 'Simulated OCR timeout (demo record)' : null,
          aiExplanation: `${b.note} ${DEMO_DISCLAIMER}`,
        },
      },
      { upsert: true, new: true },
    );

    const existingItems = await BillItemModel.countDocuments({ billId: bill._id });
    if (existingItems === 0 && b.sub !== null) {
      const half = Math.round(b.sub / 2);
      const item1 = await BillItemModel.create({
        billId: bill._id,
        originalDescription: i === 3 ? 'Complete Blood Count Panel (Demo)' : 'Consultation & OPD Fee (Demo)',
        normalizedDescription: i === 3 ? 'complete blood count panel' : 'consultation opd fee',
        category: i === 3 ? 'LABORATORY' : 'CONSULTATION',
        quantity: 1,
        unitPrice: half,
        totalAmount: half,
        extractionConfidence: i === 5 ? 0.58 : 0.96,
      });
      const item2 = await BillItemModel.create({
        billId: bill._id,
        originalDescription:
          i === 3
            ? 'Complete Blood Count Panel (Demo)'
            : i === 8
              ? 'Misc Admin Line Item (Demo)'
              : 'Diagnostic & Pharmacy Bundle (Demo)',
        normalizedDescription: i === 3 ? 'complete blood count panel' : 'misc bundle',
        category: i === 3 ? 'LABORATORY' : i === 8 ? 'UNCLASSIFIED' : 'MEDICINES',
        quantity: i === 4 ? 12 : 1,
        unitPrice: b.sub - half,
        totalAmount: b.sub - half,
        extractionConfidence: i === 5 ? 0.54 : 0.94,
      });

      if (i === 3 || i === 4 || i === 7 || i === 8) {
        await BillFindingModel.create({
          billId: bill._id,
          billItemIds: [item1._id.toString(), item2._id.toString()],
          findingType: i === 3 ? 'POSSIBLE_DUPLICATE' : i === 4 ? 'HIGH_QUANTITY' : i === 7 ? 'ARITHMETIC_MISMATCH' : 'UNCLASSIFIED_ITEM',
          severity: i === 7 ? 'HIGH' : 'MEDIUM',
          description: b.note,
          reason: 'Flagged by deterministic demo analysis rules for patient review.',
          evidence: `Demo bill ${b.title} (${DEMO_TAG})`,
          amountInvolved: i === 7 ? 850 : b.sub - half,
          detectionMethod: 'DETERMINISTIC',
          confidence: 0.9,
          reviewStatus: i === 3 ? 'POSSIBLE_DUPLICATE' : 'NEEDS_REVIEW',
          suggestedAction: 'Confirm line-item details directly with the billing desk.',
        });
      }
    }
  }

  // --------------------------------------------------------------------------
  // 8. Bhopal Healthcare Budgets (10) & Expenses (30) — Mathematically Consistent
  // --------------------------------------------------------------------------
  for (let i = 0; i < 10; i++) {
    const patient = patients[i];
    const mode = i % 3 === 0 ? 'UNDER' : i % 3 === 1 ? 'NEAR' : 'OVER';
    const planned = 15000 + i * 2000;
    const targetRatio = mode === 'UNDER' ? 0.55 : mode === 'NEAR' ? 0.9 : 1.15;
    const e1 = Math.round(planned * targetRatio * 0.35);
    const e2 = Math.round(planned * targetRatio * 0.35);
    const e3 = Math.round(planned * targetRatio * 0.3);
    const actualSum = e1 + e2 + e3;

    await BudgetModel.findOneAndUpdate(
      { userId: patient._id, budgetName: `Bhopal Monthly Health Budget (Demo ${i + 1})` },
      {
        $set: {
          currency: 'INR',
          plannedAmount: planned,
          actualAmount: actualSum,
          startDate: daysAgo(20),
          status: 'ACTIVE',
          expenses: [
            { category: 'CONSULTATION', title: 'OPD Consultation (Demo)', plannedAmount: Math.round(planned * 0.3), actualAmount: e1, status: 'PAID', expenseDate: daysAgo(15) },
            { category: 'DIAGNOSTICS', title: 'Lab & Imaging Tests (Demo)', plannedAmount: Math.round(planned * 0.35), actualAmount: e2, status: 'PAID', expenseDate: daysAgo(10) },
            { category: 'MEDICINES', title: 'Pharmacy Refill (Demo)', plannedAmount: Math.round(planned * 0.35), actualAmount: e3, status: 'PAID', expenseDate: daysAgo(4) },
          ],
        },
      },
      { upsert: true, new: true },
    );
  }

  // --------------------------------------------------------------------------
  // 9. Saved Hospitals & Doctors for Seeded Bhopal Patients
  // --------------------------------------------------------------------------
  for (let i = 0; i < 10; i++) {
    const patient = patients[i];
    const hosp = hospitals[i % hospitals.length];
    const doc = doctors[i % doctors.length];
    await SavedItemModel.findOneAndUpdate(
      { userId: patient._id, itemType: 'HOSPITAL', itemId: hosp._id },
      { $setOnInsert: { createdAt: daysAgo(i + 1) } },
      { upsert: true },
    );
    await SavedItemModel.findOneAndUpdate(
      { userId: patient._id, itemType: 'DOCTOR', itemId: doc._id },
      { $setOnInsert: { createdAt: daysAgo(i + 1) } },
      { upsert: true },
    );
  }

  // --------------------------------------------------------------------------
  // 10. Bhopal AI Demo Conversations (10 — EN / HI / Hinglish, Zero Live LLM Calls)
  // --------------------------------------------------------------------------
  const chatDefs = [
    { lang: 'english' as const, title: 'Find a suitable specialty in Bhopal', q: 'Help me find a suitable specialty in Bhopal for knee pain.', a: 'For recurring knee pain, an Orthopedic specialist is typically consulted first. You can explore demo Bhopal orthopedic listings in MP Nagar or Kolar Road. Note: This is synthetic demo guidance, not a diagnosis.' },
    { lang: 'hinglish' as const, title: 'Compare hospitals in MP Nagar', q: 'MP Nagar Bhopal me demo hospitals kaise compare karein?', a: 'Aap MedOnly Cost Intelligence page par room category aur estimated INR range compare kar sakte hain. Ye sab synthetic Bhopal demo records hain.' },
    { lang: 'english' as const, title: 'Treatment cost options in Bhopal', q: 'Explain cataract treatment cost options in Bhopal.', a: 'In our Bhopal demo catalog, illustrative cataract surgery ranges vary by room category (General Ward to Deluxe Room). Actual charges depend on lens type and hospital policy.' },
    { lang: 'hinglish' as const, title: 'Doctors near Arera Colony', q: 'Arera Colony Bhopal ke paas doctor kaise dhundein?', a: 'Find Doctors section me city Bhopal aur specialty select karein. GreenCare Demo Centre — Arera Colony me demo doctors available dikhenge.' },
    { lang: 'hindi' as const, title: 'भोपाल में अस्पताल चुनने से पहले क्या देखें', q: 'भोपाल में अस्पताल चुनने से पहले किन बातों की जांच करें?', a: 'आपातकालीन सुविधा, डॉक्टर की विशेषज्ञता, कमरे की श्रेणी और पारदर्शी बिलिंग विवरण की जांच करें। यह एक डेमो जानकारी है।' },
    { lang: 'english' as const, title: 'Compare Bhopal hospital pricing', q: 'How can I compare Bhopal hospital pricing fairly?', a: 'Always compare the same procedure code and identical room category side by side, and check what components are excluded.' },
    { lang: 'hinglish' as const, title: 'Understand this medical bill', q: 'Medical bill me duplicate charges kaise check karein?', a: 'Bill Analyzer page me repeated descriptions, quantities, aur total arithmetic mismatch review ke liye highlight hote hain. Final verification hamesha hospital billing desk se karein.' },
    { lang: 'english' as const, title: 'Plan monthly healthcare budget', q: 'How can I plan my monthly healthcare budget in INR?', a: 'Use the Budget Planner to split planned spend across consultations, diagnostics, and medicines, then log actual INR payments.' },
    { lang: 'hinglish' as const, title: 'Generic medicines in Bhopal', q: 'Bhopal me generic medicines price kaise compare karein?', a: 'Medicine Optimizer me same active ingredient aur dosage form wale demo products ke INR prices compare karein. Badlav se pehle doctor ya pharmacist se salaah lein.' },
    { lang: 'english' as const, title: 'Preparing for a Cardiology visit', q: 'What questions should I ask a Cardiologist in Bhopal?', a: 'Bring prior ECG/blood reports, list current medicines, and ask about evaluation steps, follow-up timelines, and estimated test costs.' },
  ];

  for (let i = 0; i < chatDefs.length; i++) {
    const c = chatDefs[i];
    const patient = patients[i % patients.length];
    const conv = await ConversationModel.findOneAndUpdate(
      { userId: patient._id, title: c.title },
      {
        $set: {
          status: 'ACTIVE',
          contextState: { demoSeed: DEMO_TAG, city: 'Bhopal' },
          lastMessageAt: daysAgo(i),
        },
      },
      { upsert: true, new: true },
    );
    const msgCount = await MessageModel.countDocuments({ conversationId: conv._id });
    if (msgCount === 0) {
      await MessageModel.create([
        { conversationId: conv._id, role: 'user', content: c.q, language: c.lang },
        {
          conversationId: conv._id,
          role: 'assistant',
          content: c.a,
          language: c.lang,
          limitations: [DEMO_DISCLAIMER],
          llmModel: 'DEMO_SYNTHETIC_SEED',
        },
      ]);
    }
  }

  // --------------------------------------------------------------------------
  // 11. Demo Notifications & Audit Log Entry
  // --------------------------------------------------------------------------
  for (let i = 0; i < patients.length; i++) {
    const p = patients[i];
    await NotificationModel.findOneAndUpdate(
      { userId: p._id, title: '[DEMO] Welcome to MedOnly Bhopal' },
      {
        $set: {
          category: 'SYSTEM',
          message: `Your account is configured for Bhopal, Madhya Pradesh (INR). ${DEMO_DISCLAIMER}`,
          isRead: i % 2 === 0,
        },
      },
      { upsert: true },
    );
  }

  const anyAdmin = await UserModel.findOne({ role: 'ADMIN' }).select('_id');
  if (anyAdmin) {
    const existingSeedLog = await AdminAuditLogModel.countDocuments({
      action: 'SEED_BHOPAL_DEMO',
      'metadata.demoSeed': DEMO_TAG,
    });
    if (existingSeedLog === 0) {
      await AdminAuditLogModel.create({
        actorId: anyAdmin._id,
        action: 'SEED_BHOPAL_DEMO',
        entityType: 'Platform',
        summary: 'Seeded Bhopal, MP synthetic demonstration database (idempotent, non-destructive).',
        metadata: { demoSeed: DEMO_TAG, city: 'Bhopal', state: 'Madhya Pradesh' },
      });
    }
  }

  console.log('✅ Bhopal demo seeding completed!');
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
