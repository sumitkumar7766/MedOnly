import { z } from 'zod';
import { HospitalModel } from '../../models/Hospital.model';
import { DoctorModel } from '../../models/Doctor.model';
import { TreatmentModel } from '../../models/Treatment.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { DiagnosticCostRecordModel } from '../../models/Diagnostic.model';
import { MedicineProductModel } from '../../models/Medicine.model';
import { BillFindingModel, BillItemModel, MedicalBillModel } from '../../models/MedicalBill.model';
import { SavedItemModel } from '../../models/SavedItem.model';
import { BudgetModel } from '../../models/Budget.model';
import { calculateCostEstimate } from '../costs/cost.routes';
import { checkEquivalence } from '../medicines/medicine.routes';
import type {
  AffordabilityTier,
  AiCostResultCard,
  AiDoctorResultCard,
  AiHospitalResultCard,
  AiMedicineResultCard,
  AiSourceRef,
  RoomCategory,
} from '@medonly/shared-types';

export const APPROVED_AI_TOOLS = [
  'search_hospitals',
  'get_hospital_details',
  'search_doctors',
  'search_specialties',
  'estimate_treatment_cost',
  'compare_hospital_costs',
  'search_diagnostic_prices',
  'get_bill_analysis',
  'search_medicine',
  'compare_medicine_prices',
  'get_patient_saved_hospitals',
  'get_healthcare_budget_summary',
] as const;

export type ApprovedAiToolName = (typeof APPROVED_AI_TOOLS)[number];

export interface PlannedToolCall {
  name: string;
  args?: Record<string, unknown>;
}

export interface ToolExecutionBundle {
  hospitalResults: AiHospitalResultCard[];
  costResults: AiCostResultCard[];
  doctorResults: AiDoctorResultCard[];
  medicineResults: AiMedicineResultCard[];
  billSummary: Record<string, unknown> | null;
  budgetSummary: Record<string, unknown> | null;
  diagnosticResults: Array<Record<string, unknown>>;
  availableSpecialties: string[];
  sources: AiSourceRef[];
  limitations: string[];
  executedTools: string[];
}

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapSpecialtyToHospitalFilter(specialty: string): string {
  const s = specialty.toLowerCase();
  if (s.includes('orthopedic')) return 'orthoped';
  if (s.includes('cardiolog')) return 'cardio';
  if (s.includes('neurolog')) return 'neuro';
  if (s.includes('ophthalmolog')) return 'ophthal|eye';
  if (s.includes('gynecolog')) return 'gynec|obstet|matern';
  if (s.includes('dermatolog')) return 'dermat|skin';
  if (s.includes('gastro')) return 'gastro';
  if (s.includes('pediatric')) return 'pediatr|child';
  if (s.includes('pulmon')) return 'pulmon|chest|resp';
  if (s.includes('ent')) return 'ent|ear';
  if (s.includes('urolog')) return 'urol';
  if (s.includes('dent')) return 'dent';
  if (s.includes('psych')) return 'psych|mental';
  if (s.includes('general physician')) return 'general';
  return escapeRx(specialty);
}

function classifyAffordability(
  items: Array<{ id: string; midpoint: number }>,
): Map<string, AffordabilityTier> {
  const result = new Map<string, AffordabilityTier>();
  if (items.length < 2) {
    for (const item of items) result.set(item.id, 'MID_RANGE');
    return result;
  }
  const sorted = [...items].sort((a, b) => a.midpoint - b.midpoint);
  const low = sorted[0].midpoint;
  const high = sorted[sorted.length - 1].midpoint;
  if (high - low < 1) {
    for (const item of items) result.set(item.id, 'MID_RANGE');
    return result;
  }
  const range = high - low;
  for (const item of items) {
    const ratio = (item.midpoint - low) / range;
    if (ratio <= 0.33) result.set(item.id, 'MORE_AFFORDABLE');
    else if (ratio <= 0.67) result.set(item.id, 'MID_RANGE');
    else result.set(item.id, 'HIGHER_ESTIMATED_COST');
  }
  return result;
}

const ROOM_CATEGORIES = ['GENERAL_WARD', 'SHARED_ROOM', 'PRIVATE_ROOM', 'DELUXE_ROOM', 'ICU'] as const;

const searchHospitalsArgs = z.object({
  city: z.string().trim().max(80).nullable().optional(),
  pincode: z.string().trim().max(10).nullable().optional(),
  specialty: z.string().trim().max(80).nullable().optional(),
  type: z.enum(['GOVERNMENT', 'PRIVATE', 'TRUST_CHARITABLE', 'CLINIC', 'DIAGNOSTIC_CENTER']).nullable().optional(),
  limit: z.number().int().min(1).max(10).default(5),
});

const hospitalDetailsArgs = z.object({
  hospitalId: z.string().trim().min(12).max(40),
});

const searchDoctorsArgs = z.object({
  city: z.string().trim().max(80).nullable().optional(),
  specialty: z.string().trim().max(80).nullable().optional(),
  limit: z.number().int().min(1).max(10).default(5),
});

const estimateCostArgs = z.object({
  treatmentQuery: z.string().trim().min(1).max(120),
  city: z.string().trim().max(80).nullable().optional(),
  roomCategory: z.enum(ROOM_CATEGORIES).default('PRIVATE_ROOM'),
});

const compareHospitalCostsArgs = z.object({
  treatmentId: z.string().trim().min(12).max(40),
  city: z.string().trim().min(2).max(80),
  roomCategory: z.enum(ROOM_CATEGORIES).default('PRIVATE_ROOM'),
  hospitalIds: z.array(z.string().trim().min(12)).min(2).max(5),
});

const diagnosticsArgs = z.object({
  q: z.string().trim().max(80).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
});

const billArgs = z.object({
  billId: z.string().trim().max(40).nullable().optional(),
});

const medicineSearchArgs = z.object({
  q: z.string().trim().max(80).nullable().optional(),
});

const medicineCompareArgs = z.object({
  productId: z.string().trim().min(12).max(40),
});

function buildDirectionsUrl(location?: { coordinates?: [number, number] } | null): string | null {
  const coords = location?.coordinates;
  if (!coords || coords.length !== 2) return null;
  const [lng, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export async function executeApprovedTools(
  userId: string,
  plannedTools: PlannedToolCall[],
  contextCity?: string | null,
): Promise<ToolExecutionBundle> {
  const bundle: ToolExecutionBundle = {
    hospitalResults: [],
    costResults: [],
    doctorResults: [],
    medicineResults: [],
    billSummary: null,
    budgetSummary: null,
    diagnosticResults: [],
    availableSpecialties: [],
    sources: [],
    limitations: [],
    executedTools: [],
  };

  const seenSources = new Set<string>();
  const addSource = (src: AiSourceRef) => {
    const key = `${src.name}|${src.verificationStatus}`;
    if (!seenSources.has(key)) {
      seenSources.add(key);
      bundle.sources.push(src);
    }
  };

  const bounded = plannedTools.slice(0, 3);
  for (const call of bounded) {
    if (!APPROVED_AI_TOOLS.includes(call.name as ApprovedAiToolName)) {
      bundle.limitations.push(`Skipped unapproved tool request: ${call.name}`);
      continue;
    }
    const rawArgs = call.args ?? {};

    switch (call.name as ApprovedAiToolName) {
      case 'search_hospitals': {
        const parsed = searchHospitalsArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const { city, pincode, specialty, type, limit } = parsed.data;
        const filter: Record<string, unknown> = { isActive: true };
        if (city) filter.city = new RegExp(`^${escapeRx(city)}$`, 'i');
        if (pincode) filter.pincode = pincode;
        if (specialty) filter.specialties = new RegExp(mapSpecialtyToHospitalFilter(specialty), 'i');
        if (type) filter.hospitalType = type;

        const docs = await HospitalModel.find(filter).sort({ name: 1 }).limit(limit).lean();
        bundle.executedTools.push('search_hospitals');

        if (docs.length === 0) {
          bundle.limitations.push(
            `No matching hospital records were found in MedOnly${city ? ` for ${city}` : ''}${specialty ? ` (${specialty})` : ''}. MedOnly never fabricates missing hospital listings.`,
          );
          break;
        }

        const priceCandidates: Array<{ id: string; midpoint: number }> = [];
        const priceByHospital = new Map<
          string,
          { min: number; max: number; room: RoomCategory; treatment: string; verification: string }
        >();

        if (city) {
          const hospitalIds = docs.map((d) => d._id);
          const costRecords = await TreatmentCostRecordModel.find({
            hospitalId: { $in: hospitalIds },
            isActive: true,
          })
            .populate('treatmentId', 'name')
            .lean();
          for (const rec of costRecords) {
            const hid = rec.hospitalId?.toString();
            if (!hid || priceByHospital.has(hid)) continue;
            const treatmentDoc = rec.treatmentId as unknown as { name?: string } | null;
            priceByHospital.set(hid, {
              min: rec.minimumCost,
              max: rec.maximumCost,
              room: rec.roomCategory,
              treatment: treatmentDoc?.name || 'Listed Procedure',
              verification: rec.provenance?.verificationStatus || 'UNVERIFIED',
            });
          }
          // Only compare affordability when records share the same treatment & room category
          const grouped = new Map<string, Array<{ id: string; midpoint: number }>>();
          for (const [hid, info] of priceByHospital.entries()) {
            const k = `${info.treatment}|${info.room}`;
            const arr = grouped.get(k) || [];
            arr.push({ id: hid, midpoint: (info.min + info.max) / 2 });
            grouped.set(k, arr);
          }
          for (const group of grouped.values()) {
            if (group.length >= 2) {
              priceCandidates.push(...group);
            }
          }
        }
        const affordabilityMap = classifyAffordability(priceCandidates);

        for (const h of docs) {
          const hid = h._id.toString();
          const priceInfo = priceByHospital.get(hid);
          const missing: string[] = [];
          if (!priceInfo) missing.push('Verified hospital-specific treatment pricing unavailable');
          if (!h.phone) missing.push('Phone number not listed');
          if (h.provenance?.verificationStatus === 'DEMO_ILLUSTRATIVE') {
            missing.push('Illustrative demo record — confirm live details directly');
          }

          bundle.hospitalResults.push({
            id: hid,
            name: h.name,
            hospitalType: h.hospitalType,
            city: h.city,
            state: h.state,
            locality: h.locality,
            address: h.address,
            specialties: h.specialties ?? [],
            facilities: h.facilities ?? [],
            emergencyAvailable: Boolean(h.emergencyAvailable),
            phone: h.phone,
            directionsUrl: buildDirectionsUrl(h.location),
            verificationStatus: h.provenance?.verificationStatus || 'UNVERIFIED',
            sourceName: h.provenance?.sourceName || 'MedOnly Directory',
            lastVerifiedAt: h.provenance?.lastVerifiedAt ?? null,
            affordabilityTier: priceInfo ? affordabilityMap.get(hid) ?? 'UNAVAILABLE' : 'UNAVAILABLE',
            estimatedMinCost: priceInfo?.min ?? null,
            estimatedMaxCost: priceInfo?.max ?? null,
            roomCategory: priceInfo?.room ?? null,
            treatmentName: priceInfo?.treatment ?? null,
            missingInformation: missing,
          });
          if (h.provenance) {
            addSource({
              name: h.provenance.sourceName,
              type: h.provenance.sourceType,
              verificationStatus: h.provenance.verificationStatus,
              lastUpdatedAt: h.provenance.lastUpdatedAt,
            });
          }
        }
        break;
      }

      case 'get_hospital_details': {
        const parsed = hospitalDetailsArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const h = await HospitalModel.findById(parsed.data.hospitalId).lean();
        bundle.executedTools.push('get_hospital_details');
        if (!h || !h.isActive) {
          bundle.limitations.push('Requested hospital details were not found.');
          break;
        }
        bundle.hospitalResults.push({
          id: h._id.toString(),
          name: h.name,
          hospitalType: h.hospitalType,
          city: h.city,
          state: h.state,
          locality: h.locality,
          address: h.address,
          specialties: h.specialties ?? [],
          facilities: h.facilities ?? [],
          emergencyAvailable: Boolean(h.emergencyAvailable),
          phone: h.phone,
          directionsUrl: buildDirectionsUrl(h.location),
          verificationStatus: h.provenance?.verificationStatus || 'UNVERIFIED',
          sourceName: h.provenance?.sourceName || 'MedOnly Directory',
          lastVerifiedAt: h.provenance?.lastVerifiedAt ?? null,
          affordabilityTier: 'UNAVAILABLE',
          missingInformation: [],
        });
        break;
      }

      case 'search_doctors': {
        const parsed = searchDoctorsArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const { city, specialty, limit } = parsed.data;
        const filter: Record<string, unknown> = { isActive: true };
        if (city) filter.city = new RegExp(`^${escapeRx(city)}$`, 'i');
        if (specialty) filter.specialty = new RegExp(mapSpecialtyToHospitalFilter(specialty), 'i');

        const docs = await DoctorModel.find(filter)
          .populate('hospitalIds', 'name')
          .sort({ fullName: 1 })
          .limit(limit)
          .lean();
        bundle.executedTools.push('search_doctors');

        if (docs.length === 0) {
          bundle.limitations.push(
            `No matching doctor records found${specialty ? ` for ${specialty}` : ''}${city ? ` in ${city}` : ''}. Live doctor availability is not claimed.`,
          );
          break;
        }
        for (const d of docs) {
          const hospitals: unknown[] = Array.isArray(d.hospitalIds) ? d.hospitalIds : [];
          bundle.doctorResults.push({
            id: d._id.toString(),
            fullName: d.fullName,
            specialty: d.specialty,
            qualifications: d.qualifications ?? [],
            experienceYears: d.experienceYears ?? null,
            hospitalNames: hospitals
              .filter((h): h is { name: string } => typeof h === 'object' && h !== null && 'name' in h)
              .map((h) => h.name),
            city: d.city,
            state: d.state,
            consultationType: d.consultationType ?? ['IN_PERSON'],
            consultationFee: d.consultationFee ?? null,
            languages: d.languages ?? [],
            verificationStatus: d.provenance?.verificationStatus || 'UNVERIFIED',
            sourceName: d.provenance?.sourceName || 'MedOnly Directory',
          });
          if (d.provenance) {
            addSource({
              name: d.provenance.sourceName,
              type: d.provenance.sourceType,
              verificationStatus: d.provenance.verificationStatus,
              lastUpdatedAt: d.provenance.lastUpdatedAt,
            });
          }
        }
        break;
      }

      case 'search_specialties': {
        const specialties = await HospitalModel.distinct('specialties', { isActive: true });
        bundle.availableSpecialties = (specialties as string[]).sort();
        bundle.executedTools.push('search_specialties');
        break;
      }

      case 'estimate_treatment_cost': {
        const parsed = estimateCostArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const { treatmentQuery, roomCategory } = parsed.data;
        const city = parsed.data.city || contextCity || 'Indore';
        const rx = new RegExp(escapeRx(treatmentQuery), 'i');
        const treatment = await TreatmentModel.findOne({
          isActive: true,
          $or: [{ name: rx }, { specialty: rx }, { category: rx }, { code: rx }],
        }).lean();
        bundle.executedTools.push('estimate_treatment_cost');

        if (!treatment) {
          bundle.limitations.push(
            `No matching treatment pricing catalog entry was found for "${treatmentQuery}". MedOnly does not fabricate treatment cost estimates.`,
          );
          break;
        }
        const estimate = await calculateCostEstimate({
          treatmentId: treatment._id.toString(),
          city,
          roomCategory: roomCategory as RoomCategory,
        });
        bundle.costResults.push({
          treatmentName: estimate.treatmentName,
          hospitalName: estimate.hospitalName,
          city: estimate.city,
          roomCategory: estimate.roomCategory,
          minimumCost: estimate.minimumCost,
          maximumCost: estimate.maximumCost,
          currency: estimate.currency,
          pricingType: estimate.pricingType,
          scope: estimate.scope,
          excludedComponents: estimate.excludedComponents,
          verificationStatus: estimate.sourceInformation[0]?.verificationStatus || 'UNVERIFIED',
          lastVerifiedAt: estimate.lastVerifiedAt,
          limitations: estimate.limitations,
        });
        if (!estimate.available && estimate.reason) {
          bundle.limitations.push(estimate.reason);
        }
        for (const src of estimate.sourceInformation) {
          addSource({
            name: src.sourceName,
            type: src.sourceType,
            verificationStatus: src.verificationStatus,
            lastUpdatedAt: src.lastUpdatedAt,
          });
        }
        break;
      }

      case 'compare_hospital_costs': {
        const parsed = compareHospitalCostsArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const { treatmentId, city, roomCategory, hospitalIds } = parsed.data;
        bundle.executedTools.push('compare_hospital_costs');
        const treatment = await TreatmentModel.findById(treatmentId).lean();
        if (!treatment) break;

        const records = await TreatmentCostRecordModel.find({
          treatmentId,
          hospitalId: { $in: hospitalIds },
          roomCategory,
          isActive: true,
        })
          .populate('hospitalId', 'name')
          .lean();

        const tiered = classifyAffordability(
          records.map((r) => {
            const hosp = r.hospitalId as unknown as { _id?: { toString(): string } } | null;
            return {
              id: hosp?._id?.toString() || r._id.toString(),
              midpoint: (r.minimumCost + r.maximumCost) / 2,
            };
          }),
        );
        for (const r of records) {
          const hosp = r.hospitalId as unknown as { _id?: { toString(): string }; name?: string } | null;
          const hid = hosp?._id?.toString() || '';
          bundle.costResults.push({
            treatmentName: treatment.name,
            hospitalName: hosp?.name || 'Hospital',
            city: r.city || city,
            roomCategory: r.roomCategory,
            minimumCost: r.minimumCost,
            maximumCost: r.maximumCost,
            currency: r.currency,
            pricingType: r.pricingType,
            scope: 'HOSPITAL_SPECIFIC',
            affordabilityTier: tiered.get(hid) ?? 'MID_RANGE',
            excludedComponents: r.excludedComponents,
            verificationStatus: r.provenance?.verificationStatus || 'UNVERIFIED',
            lastVerifiedAt: r.provenance?.lastVerifiedAt ?? null,
          });
        }
        break;
      }

      case 'search_diagnostic_prices': {
        const parsed = diagnosticsArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const filter: Record<string, unknown> = { isActive: true };
        if (parsed.data.city) filter.city = new RegExp(`^${escapeRx(parsed.data.city)}$`, 'i');
        const records = await DiagnosticCostRecordModel.find(filter)
          .populate('diagnosticTestId', 'name category')
          .limit(8)
          .lean();
        bundle.executedTools.push('search_diagnostic_prices');

        const qLower = parsed.data.q?.toLowerCase() || '';
        const filtered = qLower
          ? records.filter((r) => {
              const test = r.diagnosticTestId as unknown as { name?: string; category?: string } | null;
              return (
                test?.name?.toLowerCase().includes(qLower) ||
                test?.category?.toLowerCase().includes(qLower) ||
                r.providerName.toLowerCase().includes(qLower)
              );
            })
          : records;

        for (const r of filtered.slice(0, 5)) {
          const test = r.diagnosticTestId as unknown as { name?: string; category?: string } | null;
          bundle.diagnosticResults.push({
            testName: test?.name || 'Diagnostic Test',
            providerName: r.providerName,
            city: r.city,
            minimumPrice: r.minimumPrice,
            maximumPrice: r.maximumPrice,
            pricingType: r.pricingType,
          });
        }
        if (bundle.diagnosticResults.length === 0) {
          bundle.limitations.push('No matching diagnostic pricing records are currently available.');
        }
        break;
      }

      case 'get_bill_analysis': {
        const parsed = billArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        bundle.executedTools.push('get_bill_analysis');
        // STRICT patient ownership check
        const billQuery = parsed.data.billId
          ? { _id: parsed.data.billId, userId }
          : { userId };
        const bill = await MedicalBillModel.findOne(billQuery).sort({ createdAt: -1 }).lean();
        if (!bill) {
          bundle.limitations.push(
            'No uploaded medical bill was found in your account. Upload a bill or enter line items in the Bill Analyzer first.',
          );
          break;
        }
        const [items, findings] = await Promise.all([
          BillItemModel.find({ billId: bill._id }).limit(40).lean(),
          BillFindingModel.find({ billId: bill._id }).limit(20).lean(),
        ]);
        bundle.billSummary = {
          billId: bill._id.toString(),
          fileName: bill.originalFileName,
          hospitalName: bill.hospitalName || 'Not specified',
          processingStatus: bill.processingStatus,
          printedTotal: bill.printedTotal ?? null,
          arithmeticValidation: bill.arithmeticValidation ?? null,
          itemCount: items.length,
          items: items.map((i) => ({
            description: i.originalDescription,
            category: i.category,
            quantity: i.quantity,
            totalAmount: i.totalAmount,
          })),
          findings: findings.map((f) => ({
            type: f.findingType,
            severity: f.severity,
            description: f.description,
            reason: f.reason,
            reviewStatus: f.reviewStatus,
          })),
        };
        if (items.length === 0) {
          bundle.limitations.push(
            'This bill has no extracted or manual line items yet. Automated OCR requires an OCR provider; you can add items manually in the Bill Analyzer.',
          );
        }
        addSource({
          name: `Patient Bill: ${bill.originalFileName}`,
          type: 'PATIENT_UPLOAD',
          verificationStatus: bill.processingStatus === 'ANALYSIS_COMPLETED' ? 'VERIFIED' : 'UNVERIFIED',
        });
        break;
      }

      case 'search_medicine': {
        const parsed = medicineSearchArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const q = parsed.data.q?.trim() || '';
        const filter: Record<string, unknown> = { isActive: true };
        if (q) {
          const rx = new RegExp(escapeRx(q), 'i');
          filter.$or = [
            { brandName: rx },
            { genericName: rx },
            { 'activeIngredients.name': rx },
          ];
        }
        const products = await MedicineProductModel.find(filter).sort({ price: 1 }).limit(8);
        bundle.executedTools.push('search_medicine');
        if (products.length === 0) {
          bundle.limitations.push(
            `No medicine catalog records matched "${q}". MedOnly never fabricates medicine prices or stock.`,
          );
          break;
        }
        // Prefer a standard IMMEDIATE-release product as the comparison reference
        const ref =
          products.find((p) => p.releaseType.toUpperCase() === 'IMMEDIATE') ?? products[0];
        const refPerUnit = ref.price !== null && ref.packSize > 0 ? ref.price / ref.packSize : null;
        for (const p of products.slice(0, 5)) {
          const equiv = p._id.equals(ref._id) ? { match: true, reasons: [] } : checkEquivalence(ref, p);
          const perUnit = p.price !== null && p.packSize > 0 ? p.price / p.packSize : null;
          const savingsPercent =
            equiv.match && refPerUnit && perUnit && refPerUnit > 0
              ? Math.round(((refPerUnit - perUnit) / refPerUnit) * 1000) / 10
              : null;
          bundle.medicineResults.push({
            brandName: p.brandName,
            genericName: p.genericName,
            dosageForm: p.dosageForm,
            route: p.route,
            releaseType: p.releaseType,
            packSize: p.packSize,
            packUnit: p.packUnit,
            price: p.price,
            currency: p.currency,
            isEquivalent: equiv.match,
            potentialSavingsPercent: savingsPercent,
            verificationStatus: p.provenance?.verificationStatus || 'UNVERIFIED',
            warning: p.narrowTherapeuticIndex
              ? 'Narrow therapeutic index — do not switch without physician approval.'
              : equiv.match
                ? 'Confirm any switch with your doctor or licensed pharmacist.'
                : `Not strictly equivalent: ${equiv.reasons.join(' ')}`,
          });
          if (p.provenance) {
            addSource({
              name: p.provenance.sourceName,
              type: p.provenance.sourceType,
              verificationStatus: p.provenance.verificationStatus,
              lastUpdatedAt: p.provenance.lastUpdatedAt,
            });
          }
        }
        break;
      }

      case 'compare_medicine_prices': {
        const parsed = medicineCompareArgs.safeParse(rawArgs);
        if (!parsed.success) break;
        const ref = await MedicineProductModel.findById(parsed.data.productId);
        bundle.executedTools.push('compare_medicine_prices');
        if (!ref) {
          bundle.limitations.push('Reference medicine product not found.');
          break;
        }
        const ingredientNames = (ref.activeIngredients ?? [])
          .map((i) => i.name?.trim())
          .filter(Boolean);
        const candidates = await MedicineProductModel.find({
          _id: { $ne: ref._id },
          isActive: true,
          $or: [
            { medicineId: ref.medicineId },
            ...ingredientNames.map((n) => ({
              'activeIngredients.name': new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
            })),
          ],
        }).limit(20);
        const refPerUnit = ref.price !== null && ref.packSize > 0 ? ref.price / ref.packSize : null;
        for (const c of candidates) {
          const check = checkEquivalence(ref, c);
          if (!check.match) continue;
          const cPerUnit = c.price !== null && c.packSize > 0 ? c.price / c.packSize : null;
          const savingsPercent =
            refPerUnit && cPerUnit && refPerUnit > 0
              ? Math.round(((refPerUnit - cPerUnit) / refPerUnit) * 1000) / 10
              : null;
          bundle.medicineResults.push({
            brandName: c.brandName,
            genericName: c.genericName,
            dosageForm: c.dosageForm,
            route: c.route,
            releaseType: c.releaseType,
            packSize: c.packSize,
            packUnit: c.packUnit,
            price: c.price,
            currency: c.currency,
            isEquivalent: true,
            potentialSavingsPercent: savingsPercent,
            verificationStatus: c.provenance?.verificationStatus || 'UNVERIFIED',
            warning: 'Confirm any switch with your doctor or licensed pharmacist.',
          });
        }
        break;
      }

      case 'get_patient_saved_hospitals': {
        bundle.executedTools.push('get_patient_saved_hospitals');
        // STRICT patient ownership check
        const saved = await SavedItemModel.find({ userId }).sort({ createdAt: -1 }).limit(20).lean();
        const hospitalIds = saved.filter((s) => s.itemType === 'HOSPITAL').map((s) => s.itemId);
        const doctorIds = saved.filter((s) => s.itemType === 'DOCTOR').map((s) => s.itemId);
        const [hospitals, doctors] = await Promise.all([
          hospitalIds.length ? HospitalModel.find({ _id: { $in: hospitalIds } }).lean() : [],
          doctorIds.length ? DoctorModel.find({ _id: { $in: doctorIds } }).lean() : [],
        ]);
        for (const h of hospitals) {
          bundle.hospitalResults.push({
            id: h._id.toString(),
            name: h.name,
            hospitalType: h.hospitalType,
            city: h.city,
            state: h.state,
            address: h.address,
            specialties: h.specialties ?? [],
            facilities: h.facilities ?? [],
            emergencyAvailable: Boolean(h.emergencyAvailable),
            verificationStatus: h.provenance?.verificationStatus || 'UNVERIFIED',
            sourceName: h.provenance?.sourceName || 'Saved Hospital',
            affordabilityTier: 'UNAVAILABLE',
          });
        }
        for (const d of doctors) {
          bundle.doctorResults.push({
            id: d._id.toString(),
            fullName: d.fullName,
            specialty: d.specialty,
            qualifications: d.qualifications ?? [],
            experienceYears: d.experienceYears ?? null,
            hospitalNames: [],
            city: d.city,
            state: d.state,
            consultationType: d.consultationType ?? ['IN_PERSON'],
            consultationFee: d.consultationFee ?? null,
            languages: d.languages ?? [],
            verificationStatus: d.provenance?.verificationStatus || 'UNVERIFIED',
            sourceName: d.provenance?.sourceName || 'Saved Doctor',
          });
        }
        if (saved.length === 0) {
          bundle.limitations.push('You have not saved any hospitals or doctors yet.');
        }
        break;
      }

      case 'get_healthcare_budget_summary': {
        bundle.executedTools.push('get_healthcare_budget_summary');
        // STRICT patient ownership check
        const budgets = await BudgetModel.find({ userId }).sort({ createdAt: -1 }).limit(10);
        const totalPlanned = budgets.reduce((sum, b) => sum + b.plannedAmount, 0);
        const totalActual = budgets.reduce(
          (sum, b) =>
            sum +
            b.expenses
              .filter((e) => e.status !== 'CANCELLED')
              .reduce((s, e) => s + e.actualAmount, 0),
          0,
        );
        bundle.budgetSummary = {
          count: budgets.length,
          totalPlanned,
          totalActual,
          remaining: Math.round((totalPlanned - totalActual) * 100) / 100,
          budgets: budgets.map((b) => ({
            budgetName: b.budgetName,
            plannedAmount: b.plannedAmount,
            actualAmount: b.expenses
              .filter((e) => e.status !== 'CANCELLED')
              .reduce((s, e) => s + e.actualAmount, 0),
            status: b.status,
          })),
        };
        if (budgets.length === 0) {
          bundle.limitations.push('No healthcare budgets have been created in your account yet.');
        }
        break;
      }
    }
  }

  return bundle;
}
