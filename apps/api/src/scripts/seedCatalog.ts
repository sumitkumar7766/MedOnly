import { connectDatabase, disconnectDatabase } from '../config/database';
import { HospitalModel } from '../models/Hospital.model';
import { DoctorModel } from '../models/Doctor.model';
import { TreatmentModel } from '../models/Treatment.model';
import { TreatmentCostRecordModel } from '../models/TreatmentCostRecord.model';
import { DiagnosticTestModel, DiagnosticCostRecordModel } from '../models/Diagnostic.model';
import { MedicineProductModel } from '../models/Medicine.model';

/**
 * Seeds clearly labeled DEMO_ILLUSTRATIVE development catalog data.
 * NEVER presented as verified hospital listings, ratings, or live pricing.
 */
export async function seedDemoCatalog(): Promise<void> {
  const now = new Date().toISOString();
  const demoProvenance = {
    sourceName: 'MedOnly Development Seed (Illustrative Only)',
    sourceType: 'DEMO_SEED',
    verificationStatus: 'DEMO_ILLUSTRATIVE' as const,
    lastVerifiedAt: null,
    lastUpdatedAt: now,
  };

  try {
    const h1 = await HospitalModel.findOneAndUpdate(
      { name: 'Demo City Multi-Specialty Hospital (Sample)' },
      {
        $setOnInsert: {
          name: 'Demo City Multi-Specialty Hospital (Sample)',
          hospitalType: 'PRIVATE',
          address: 'Sample Address, Vijay Nagar, Indore',
          locality: 'Vijay Nagar',
          city: 'Indore',
          state: 'Madhya Pradesh',
          pincode: '452010',
          location: { type: 'Point', coordinates: [75.8937, 22.7533] },
          specialties: ['Cardiology', 'Orthopedics', 'Neurology', 'Ophthalmology', 'General Medicine'],
          facilities: ['24x7 Emergency (Demo)', 'ICU (Demo)', 'MRI/CT Lab (Demo)', 'Pharmacy (Demo)'],
          emergencyAvailable: true,
          verifiedRating: null,
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    const h2 = await HospitalModel.findOneAndUpdate(
      { name: 'Demo Trust Care Medical Centre (Sample)' },
      {
        $setOnInsert: {
          name: 'Demo Trust Care Medical Centre (Sample)',
          hospitalType: 'TRUST_CHARITABLE',
          address: 'Sample Address, AB Road, Indore',
          locality: 'AB Road',
          city: 'Indore',
          state: 'Madhya Pradesh',
          pincode: '452001',
          location: { type: 'Point', coordinates: [75.8577, 22.7196] },
          specialties: ['General Surgery', 'Ophthalmology', 'Gynecology', 'General Medicine'],
          facilities: ['Diagnostic Lab (Demo)', 'Day Care OT (Demo)', 'Pharmacy (Demo)'],
          emergencyAvailable: false,
          verifiedRating: null,
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    await DoctorModel.findOneAndUpdate(
      { fullName: 'Dr. Sample Cardiologist (Demo)' },
      {
        $setOnInsert: {
          fullName: 'Dr. Sample Cardiologist (Demo)',
          specialty: 'Cardiologist',
          qualifications: ['MBBS (Demo)', 'MD (Demo)'],
          experienceYears: null,
          hospitalIds: [h1._id],
          city: 'Indore',
          state: 'Madhya Pradesh',
          consultationType: ['IN_PERSON'],
          languages: ['English', 'Hindi'],
          consultationFee: null,
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true },
    );

    await DoctorModel.findOneAndUpdate(
      { fullName: 'Dr. Sample Neurologist (Demo)' },
      {
        $setOnInsert: {
          fullName: 'Dr. Sample Neurologist (Demo)',
          specialty: 'Neurologist',
          qualifications: ['MBBS (Demo)', 'DM Neurology (Demo)'],
          experienceYears: null,
          hospitalIds: [h1._id],
          city: 'Indore',
          state: 'Madhya Pradesh',
          consultationType: ['IN_PERSON', 'TELECONSULT'],
          languages: ['English', 'Hindi'],
          consultationFee: null,
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true },
    );

    const cataract = await TreatmentModel.findOneAndUpdate(
      { code: 'OPH-CAT-01' },
      {
        $setOnInsert: {
          code: 'OPH-CAT-01',
          name: 'Cataract Surgery (Unilateral)',
          category: 'Ophthalmology',
          specialty: 'Ophthalmology',
          description: 'Replacement of a clouded eye lens with an intraocular lens (IOL). Final pricing varies by lens type.',
          typicalComponents: ['CONSULTATION', 'DOCTOR_FEES', 'OPERATION_THEATRE', 'CONSUMABLES', 'MEDICINES'],
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    await TreatmentModel.findOneAndUpdate(
      { code: 'ORT-KNE-01' },
      {
        $setOnInsert: {
          code: 'ORT-KNE-01',
          name: 'Total Knee Replacement',
          category: 'Orthopedics',
          specialty: 'Orthopedics',
          description: 'Surgical joint replacement procedure. Implant type and hospital stay affect total cost.',
          typicalComponents: ['DOCTOR_FEES', 'OPERATION_THEATRE', 'ROOM_CHARGES', 'CONSUMABLES', 'ANESTHESIA', 'NURSING_CHARGES'],
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    await TreatmentCostRecordModel.findOneAndUpdate(
      { hospitalId: h1._id, treatmentId: cataract._id, roomCategory: 'PRIVATE_ROOM' },
      {
        $setOnInsert: {
          hospitalId: h1._id,
          treatmentId: cataract._id,
          city: 'Indore',
          state: 'Madhya Pradesh',
          roomCategory: 'PRIVATE_ROOM',
          costComponents: [
            { name: 'DOCTOR_FEES', label: 'Surgeon & Consultation Fee (Demo)', minimumAmount: 10000, maximumAmount: 15000, quantity: 1, mandatory: true },
            { name: 'OPERATION_THEATRE', label: 'Day-care OT & Nursing (Demo)', minimumAmount: 8000, maximumAmount: 12000, quantity: 1, mandatory: true },
            { name: 'CONSUMABLES', label: 'Standard IOL & Consumables (Demo)', minimumAmount: 12000, maximumAmount: 20000, quantity: 1, mandatory: true },
          ],
          excludedComponents: ['Premium/Multifocal IOL upgrades', 'Extended stay beyond day-care'],
          minimumCost: 30000,
          maximumCost: 47000,
          currency: 'INR',
          pricingType: 'DEMO_ILLUSTRATIVE',
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true },
    );

    await TreatmentCostRecordModel.findOneAndUpdate(
      { hospitalId: h2._id, treatmentId: cataract._id, roomCategory: 'PRIVATE_ROOM' },
      {
        $setOnInsert: {
          hospitalId: h2._id,
          treatmentId: cataract._id,
          city: 'Indore',
          state: 'Madhya Pradesh',
          roomCategory: 'PRIVATE_ROOM',
          costComponents: [
            { name: 'DOCTOR_FEES', label: 'Surgeon & Consultation Fee (Demo)', minimumAmount: 7000, maximumAmount: 10000, quantity: 1, mandatory: true },
            { name: 'OPERATION_THEATRE', label: 'Day-care OT & Nursing (Demo)', minimumAmount: 6000, maximumAmount: 9000, quantity: 1, mandatory: true },
            { name: 'CONSUMABLES', label: 'Standard IOL & Consumables (Demo)', minimumAmount: 9000, maximumAmount: 14000, quantity: 1, mandatory: true },
          ],
          excludedComponents: ['Premium/Multifocal IOL upgrades'],
          minimumCost: 22000,
          maximumCost: 33000,
          currency: 'INR',
          pricingType: 'DEMO_ILLUSTRATIVE',
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true },
    );

    const cbc = await DiagnosticTestModel.findOneAndUpdate(
      { code: 'LAB-CBC-01' },
      {
        $setOnInsert: {
          code: 'LAB-CBC-01',
          name: 'Complete Blood Count (CBC)',
          category: 'Blood Tests',
          description: 'Standard hematology panel evaluating RBCs, WBCs, hemoglobin, and platelets.',
          sampleType: 'Blood',
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    await DiagnosticCostRecordModel.findOneAndUpdate(
      { diagnosticTestId: cbc._id, providerName: 'Demo Pathology Lab (Sample)' },
      {
        $setOnInsert: {
          diagnosticTestId: cbc._id,
          providerName: 'Demo Pathology Lab (Sample)',
          city: 'Indore',
          minimumPrice: 250,
          maximumPrice: 450,
          currency: 'INR',
          pricingType: 'DEMO_ILLUSTRATIVE',
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true },
    );

    await MedicineProductModel.findOneAndUpdate(
      { brandName: 'SampleBrand Paracetamol 500mg (Demo)' },
      {
        $setOnInsert: {
          medicineId: 'MED-PARA-500-TAB-IR',
          name: 'SampleBrand Paracetamol 500mg (Demo)',
          brandName: 'SampleBrand Paracetamol 500mg (Demo)',
          genericName: 'Paracetamol',
          isGeneric: false,
          category: 'Pain & Fever',
          description: 'Paracetamol 500 mg Tablet (Oral, IMMEDIATE release) — synthetic demonstration record.',
          activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
          dosageForm: 'Tablet',
          route: 'Oral',
          releaseType: 'IMMEDIATE',
          isCombination: false,
          narrowTherapeuticIndex: false,
          packSize: 15,
          packUnit: 'tablet',
          manufacturer: 'Sample Pharma A (Demo)',
          regulatoryStatus: 'DEMO_ONLY',
          price: 30,
          currency: 'INR',
          pharmacyProvider: 'DEMO_SEED',
          inStock: null,
          dataSource: 'DEMO_SEED (ILLUSTRATIVE DEMO)',
          isDemo: true,
          lastUpdatedAt: new Date(),
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true },
    );

    await MedicineProductModel.findOneAndUpdate(
      { brandName: 'GenericParacetamol 500mg (Demo)' },
      {
        $setOnInsert: {
          medicineId: 'MED-PARA-500-TAB-IR',
          name: 'GenericParacetamol 500mg (Demo)',
          brandName: 'GenericParacetamol 500mg (Demo)',
          genericName: 'Paracetamol',
          isGeneric: true,
          category: 'Pain & Fever',
          description: 'Generic Paracetamol 500 mg Tablet (Oral, IMMEDIATE release) — synthetic demonstration record.',
          activeIngredients: [{ name: 'Paracetamol', strength: '500', unit: 'mg' }],
          dosageForm: 'Tablet',
          route: 'Oral',
          releaseType: 'IMMEDIATE',
          isCombination: false,
          narrowTherapeuticIndex: false,
          packSize: 10,
          packUnit: 'tablet',
          manufacturer: 'Sample Generic Lab B (Demo)',
          regulatoryStatus: 'DEMO_ONLY',
          price: 12,
          currency: 'INR',
          pharmacyProvider: 'DEMO_SEED',
          inStock: null,
          dataSource: 'DEMO_SEED (ILLUSTRATIVE DEMO)',
          isDemo: true,
          lastUpdatedAt: new Date(),
          provenance: demoProvenance,
          isActive: true,
        },
      },
      { upsert: true },
    );

    console.log('Demo illustrative catalog seeded successfully.');
  } catch (err) {
    throw err;
  }
}

async function runCli(): Promise<void> {
  await connectDatabase();
  try {
    await seedDemoCatalog();
  } finally {
    await disconnectDatabase();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('seed:catalog failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
