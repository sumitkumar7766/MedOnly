import { z } from 'zod';
import type {
  AiHealthcareEstimateResult,
  DataProvenance,
  HealthcareCostCategoryDef,
  HealthcareEstimateItem,
  HealthcareEstimateStatus,
  HealthcareEstimateSummary,
  QuickHealthcareEstimateResult,
  RoomCategory,
} from '@medonly/shared-types';
import { TreatmentModel } from '../../models/Treatment.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { HospitalModel } from '../../models/Hospital.model';
import type { IHealthcareEstimate } from '../../models/HealthcareEstimate.model';
import { generateLlmResponse } from '../ai/llm.service';
import { env } from '../../config/environment';
import { AppError } from '../../utils/apiResponse';

export const HEALTHCARE_COST_DISCLAIMER =
  'These figures are estimates, not a hospital quotation or guarantee. Actual expenses may vary depending on the patient\'s condition, hospital, doctor, treatment plan and additional services. Confirm all charges with the healthcare provider.';

export const MISSING_PRICING_MESSAGE =
  'Reliable pricing data is currently unavailable for this combination. You can enter your expected expenses manually to create a personalized estimate.';

export const HEALTHCARE_COST_CATEGORIES: HealthcareCostCategoryDef[] = [
  {
    id: 'CONSULTATION',
    label: 'Consultation',
    subcategories: [
      'General physician',
      'Specialist consultation',
      'Surgeon consultation',
      'Follow-up consultation',
      'Emergency consultation',
    ],
    requiresHospitalization: false,
  },
  {
    id: 'SURGERY_PROCEDURES',
    label: 'Surgery & Procedures',
    subcategories: [
      'Orthopedic surgery',
      'Knee replacement',
      'Hip replacement',
      'Cataract surgery',
      'Cardiac procedures',
      'General surgery',
      'Dental surgery',
      'ENT procedures',
      'Gynecological procedures',
      'Other surgeries',
    ],
    requiresHospitalization: true,
  },
  {
    id: 'HOSPITALIZATION',
    label: 'Hospitalization',
    subcategories: [
      'Admission charges',
      'Room charges',
      'ICU charges',
      'Nursing charges',
      'Doctor rounds',
      'Hospital services',
      'Discharge charges',
    ],
    requiresHospitalization: true,
  },
  {
    id: 'DIAGNOSTICS',
    label: 'Diagnostics',
    subcategories: [
      'Blood tests',
      'Urine tests',
      'X-ray',
      'Ultrasound',
      'CT scan',
      'MRI',
      'ECG',
      'Other laboratory and imaging tests',
    ],
    requiresHospitalization: false,
  },
  {
    id: 'MEDICINES',
    label: 'Medicines',
    subcategories: [
      'Prescribed medicines',
      'Hospital medicines',
      'Consumables',
      'Medical supplies',
    ],
    requiresHospitalization: false,
  },
  {
    id: 'REHABILITATION',
    label: 'Rehabilitation',
    subcategories: [
      'Physiotherapy session',
      'Rehabilitation package',
      'Occupational therapy',
      'Post-surgery recovery services',
    ],
    requiresHospitalization: false,
  },
  {
    id: 'DENTAL',
    label: 'Dental Care',
    subcategories: [
      'Consultation',
      'Root canal',
      'Dental filling',
      'Extraction',
      'Crown',
      'Braces',
      'Dental implants',
    ],
    requiresHospitalization: false,
  },
  {
    id: 'EYE_CARE',
    label: 'Eye Care',
    subcategories: [
      'Eye examination',
      'Cataract procedure',
      'Vision correction procedures',
      'Other eye care services',
    ],
    requiresHospitalization: false,
  },
  {
    id: 'MATERNITY',
    label: 'Maternity',
    subcategories: [
      'Normal delivery',
      'C-section',
      'Antenatal services',
      'Diagnostic tests',
      'Hospital stay',
    ],
    requiresHospitalization: true,
  },
  {
    id: 'HOME_HEALTHCARE',
    label: 'Home Healthcare',
    subcategories: [
      'Home nursing',
      'Caregiver services',
      'Home sample collection',
      'Home physiotherapy',
      'Medical equipment rental',
    ],
    requiresHospitalization: false,
  },
  {
    id: 'OTHER',
    label: 'Other Healthcare Services',
    subcategories: ['Preventive health checkup', 'Transport / ambulance', 'Other expenses'],
    requiresHospitalization: false,
  },
];

const ROOM_CATEGORIES: RoomCategory[] = [
  'GENERAL_WARD',
  'SHARED_ROOM',
  'PRIVATE_ROOM',
  'DELUXE_ROOM',
  'ICU',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isRecordActive(effectiveTo?: Date | null): boolean {
  if (!effectiveTo) return true;
  return effectiveTo.getTime() >= Date.now();
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function mapHospitalTypeFilter(hospitalType?: string): string | null {
  if (!hospitalType) return null;
  const upper = hospitalType.trim().toUpperCase();
  if (upper === 'GOVERNMENT') return 'GOVERNMENT';
  if (upper === 'PRIVATE') return 'PRIVATE';
  if (upper === 'TRUST' || upper === 'TRUST_CHARITABLE' || upper === 'CHARITABLE') {
    return 'TRUST_CHARITABLE';
  }
  return null;
}

function deriveStatusFromProvenance(
  provenanceList: DataProvenance[],
  pricingTypes: string[],
): HealthcareEstimateStatus {
  if (provenanceList.length === 0) return 'INSUFFICIENT_PRICING_DATA';
  if (
    pricingTypes.some((p) => p === 'DEMO_ILLUSTRATIVE') ||
    provenanceList.every((p) => p.verificationStatus === 'DEMO_ILLUSTRATIVE')
  ) {
    return 'ILLUSTRATIVE_DEMO_ESTIMATE';
  }
  if (
    provenanceList.every(
      (p) =>
        p.verificationStatus === 'VERIFIED' || p.verificationStatus === 'HOSPITAL_PUBLISHED',
    )
  ) {
    return 'VERIFIED_ESTIMATE';
  }
  return 'INDICATIVE_ESTIMATE';
}

export function calculateCustomTotals(input: {
  items: Array<{
    name: string;
    category: string;
    quantity: number;
    unit?: string;
    unitPrice: number;
    source?: HealthcareEstimateItem['source'];
    notes?: string;
  }>;
  discount?: number;
  confirmedInsuranceCoverage?: number;
}): {
  items: HealthcareEstimateItem[];
  subtotal: number;
  discount: number;
  confirmedInsuranceCoverage: number;
  netEstimatedCost: number;
  outOfPocketEstimate: number;
} {
  const normalizedItems: HealthcareEstimateItem[] = input.items.map((item) => {
    const qty = Number(item.quantity);
    const price = Number(item.unitPrice);
    if (!Number.isFinite(qty) || qty < 0) {
      throw new AppError(400, `Invalid quantity for "${item.name}".`);
    }
    if (!Number.isFinite(price) || price < 0) {
      throw new AppError(400, `Invalid unit price for "${item.name}".`);
    }
    return {
      name: item.name.trim(),
      category: item.category.trim() || 'OTHER',
      quantity: qty,
      unit: item.unit?.trim() || 'unit',
      unitPrice: roundMoney(price),
      total: roundMoney(qty * price),
      source: item.source || 'USER_PROVIDED',
      notes: item.notes?.trim() || undefined,
    };
  });

  const subtotal = roundMoney(normalizedItems.reduce((acc, it) => acc + it.total, 0));
  const rawDiscount = Number(input.discount ?? 0);
  const rawInsurance = Number(input.confirmedInsuranceCoverage ?? 0);
  if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
    throw new AppError(400, 'Discount cannot be negative.');
  }
  if (!Number.isFinite(rawInsurance) || rawInsurance < 0) {
    throw new AppError(400, 'Insurance coverage cannot be negative.');
  }
  if (rawDiscount > subtotal) {
    throw new AppError(400, 'Discount cannot exceed the subtotal.');
  }

  const discount = roundMoney(rawDiscount);
  const netEstimatedCost = roundMoney(Math.max(0, subtotal - discount));
  const confirmedInsuranceCoverage = roundMoney(Math.min(rawInsurance, netEstimatedCost));
  const outOfPocketEstimate = roundMoney(Math.max(0, netEstimatedCost - confirmedInsuranceCoverage));

  return {
    items: normalizedItems,
    subtotal,
    discount,
    confirmedInsuranceCoverage,
    netEstimatedCost,
    outOfPocketEstimate,
  };
}

export async function calculateQuickEstimate(input: {
  treatmentId?: string;
  serviceName?: string;
  category?: string;
  city: string;
  hospitalId?: string;
  hospitalType?: string;
  roomCategory?: string;
  duration?: number | null;
}): Promise<QuickHealthcareEstimateResult> {
  const city = input.city.trim();
  const requestedRoom = (input.roomCategory || 'NOT_APPLICABLE').toUpperCase();
  const dbRoomFilter = ROOM_CATEGORIES.includes(requestedRoom as RoomCategory)
    ? (requestedRoom as RoomCategory)
    : undefined;
  const normalizedHospitalType = mapHospitalTypeFilter(input.hospitalType);
  const duration = input.duration && input.duration > 0 ? input.duration : null;

  let treatment = null;
  if (input.treatmentId) {
    treatment = await TreatmentModel.findById(input.treatmentId).lean();
    if (!treatment) throw new AppError(404, 'Selected treatment not found in catalog.');
  } else if (input.serviceName?.trim()) {
    const rx = new RegExp(escapeRegex(input.serviceName.trim()), 'i');
    treatment = await TreatmentModel.findOne({
      isActive: true,
      $or: [{ name: rx }, { specialty: rx }, { category: rx }],
    }).lean();
  }

  const resolvedServiceName = treatment?.name || input.serviceName?.trim() || 'Healthcare Service';
  const resolvedCategory = treatment?.category || input.category?.trim() || 'OTHER';

  if (!treatment) {
    return {
      available: false,
      serviceName: resolvedServiceName,
      treatmentId: null,
      category: resolvedCategory,
      city,
      hospitalType: input.hospitalType || 'NOT_SURE',
      hospitalId: input.hospitalId ?? null,
      hospitalName: null,
      roomCategory: requestedRoom,
      duration,
      currency: 'INR',
      estimateStatus: 'INSUFFICIENT_PRICING_DATA',
      minimumCost: null,
      maximumCost: null,
      midpointCost: null,
      costComponents: [],
      excludedExpenses: [],
      sourceInformation: [],
      lastUpdatedAt: null,
      limitations: [MISSING_PRICING_MESSAGE],
      reason: MISSING_PRICING_MESSAGE,
      disclaimer: HEALTHCARE_COST_DISCLAIMER,
    };
  }

  const filter: Record<string, unknown> = {
    treatmentId: treatment._id,
    isActive: true,
    city: new RegExp(`^${escapeRegex(city)}$`, 'i'),
  };
  if (dbRoomFilter) {
    filter.roomCategory = dbRoomFilter;
  }
  if (input.hospitalId) {
    filter.hospitalId = input.hospitalId;
  } else if (normalizedHospitalType) {
    const matchingHospitals = await HospitalModel.find({
      city: new RegExp(`^${escapeRegex(city)}$`, 'i'),
      hospitalType: normalizedHospitalType,
      isActive: true,
    })
      .select('_id')
      .lean();
    if (matchingHospitals.length > 0) {
      filter.hospitalId = { $in: matchingHospitals.map((h) => h._id) };
    } else {
      return {
        available: false,
        serviceName: resolvedServiceName,
        treatmentId: treatment._id.toString(),
        category: resolvedCategory,
        city,
        hospitalType: input.hospitalType || 'NOT_SURE',
        hospitalId: null,
        hospitalName: null,
        roomCategory: requestedRoom,
        duration,
        currency: 'INR',
        estimateStatus: 'INSUFFICIENT_PRICING_DATA',
        minimumCost: null,
        maximumCost: null,
        midpointCost: null,
        costComponents: [],
        excludedExpenses: [],
        sourceInformation: [],
        lastUpdatedAt: null,
        limitations: [MISSING_PRICING_MESSAGE],
        reason: `No active pricing records found for ${resolvedServiceName} in ${input.hospitalType?.replace(/_/g, ' ')} hospitals in ${city}.`,
        disclaimer: HEALTHCARE_COST_DISCLAIMER,
      };
    }
  }

  const rawRecords = await TreatmentCostRecordModel.find(filter).sort({ updatedAt: -1 }).lean();
  const activeRecords = rawRecords.filter((r) => isRecordActive(r.effectiveTo));

  if (activeRecords.length === 0) {
    return {
      available: false,
      serviceName: resolvedServiceName,
      treatmentId: treatment._id.toString(),
      category: resolvedCategory,
      city,
      hospitalType: input.hospitalType || 'NOT_SURE',
      hospitalId: input.hospitalId ?? null,
      hospitalName: null,
      roomCategory: requestedRoom,
      duration,
      currency: 'INR',
      estimateStatus: 'INSUFFICIENT_PRICING_DATA',
      minimumCost: null,
      maximumCost: null,
      midpointCost: null,
      costComponents: [],
      excludedExpenses: [],
      sourceInformation: [],
      lastUpdatedAt: null,
      limitations: [MISSING_PRICING_MESSAGE],
      reason: MISSING_PRICING_MESSAGE,
      disclaimer: HEALTHCARE_COST_DISCLAIMER,
    };
  }

  const minCost = Math.min(...activeRecords.map((r) => r.minimumCost));
  const maxCost = Math.max(...activeRecords.map((r) => r.maximumCost));
  const midpointCost = roundMoney((minCost + maxCost) / 2);
  const primary = activeRecords[0];
  const provenanceList = activeRecords.map((r) => r.provenance);
  const estimateStatus = deriveStatusFromProvenance(
    provenanceList,
    activeRecords.map((r) => r.pricingType),
  );

  let hospitalName: string | null = null;
  if (input.hospitalId) {
    const h = await HospitalModel.findById(input.hospitalId).select('name').lean();
    hospitalName = h?.name ?? null;
  }

  const limitations: string[] = [];
  if (estimateStatus === 'ILLUSTRATIVE_DEMO_ESTIMATE') {
    limitations.push(
      'Contains clearly labelled illustrative demo records — not verified hospital quotations.',
    );
  }
  if (activeRecords.length >= 2) {
    limitations.push(`Aggregated across ${activeRecords.length} active pricing record(s) in ${city}.`);
  }
  if (duration) {
    limitations.push(
      `Requested duration: ${duration} day(s). Verify room and nursing per-day charges with the hospital billing desk.`,
    );
  }

  return {
    available: true,
    serviceName: resolvedServiceName,
    treatmentId: treatment._id.toString(),
    category: resolvedCategory,
    city,
    hospitalType: input.hospitalType || 'NOT_SURE',
    hospitalId: input.hospitalId ?? null,
    hospitalName,
    roomCategory: requestedRoom,
    duration,
    currency: primary.currency || 'INR',
    estimateStatus,
    minimumCost: minCost,
    maximumCost: maxCost,
    midpointCost,
    costComponents: (primary.costComponents ?? []).map((c) => ({
      name: c.name,
      label: c.label,
      minimumAmount: c.minimumAmount,
      maximumAmount: c.maximumAmount,
      source: primary.provenance.sourceName,
      confidence:
        estimateStatus === 'VERIFIED_ESTIMATE'
          ? 'verified'
          : estimateStatus === 'ILLUSTRATIVE_DEMO_ESTIMATE'
            ? 'demo'
            : 'indicative',
    })),
    excludedExpenses: primary.excludedComponents ?? [],
    sourceInformation: provenanceList,
    lastUpdatedAt: primary.provenance.lastUpdatedAt || primary.updatedAt?.toISOString() || null,
    limitations,
    disclaimer: HEALTHCARE_COST_DISCLAIMER,
  };
}

// ============================================================================
// OpenRouter AI-Assisted Estimator (Server-Side, Pricing-Grounded, Zod-Validated)
// ============================================================================
const aiExtractionSchema = z.object({
  serviceName: z.string().trim().min(1).max(160).default('Healthcare Service'),
  category: z.string().trim().max(80).default('OTHER'),
  city: z.string().trim().max(80).default(''),
  hospitalType: z.string().trim().max(40).default('NOT_SURE'),
  roomCategory: z.string().trim().max(40).default('NOT_APPLICABLE'),
  duration: z.number().min(0).max(365).nullable().optional().default(null),
  suggestedExpenseCategories: z.array(z.string().trim().max(80)).max(12).optional().default([]),
  missingInformation: z.array(z.string().trim().max(160)).max(8).optional().default([]),
  clarificationQuestion: z.string().trim().max(300).nullable().optional().default(null),
});

function extractJsonBlock(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function deterministicExtractFallback(prompt: string, defaultCity: string) {
  const lower = prompt.toLowerCase();
  const cityMatch = lower.match(/\b(bhopal|indore|delhi|mumbai|pune|jaipur|bengaluru|bangalore|hyderabad|chennai|kolkata)\b/);
  const durationMatch = lower.match(/(\d+)\s*(day|days|din|month|mahine)/);
  let duration: number | null = null;
  if (durationMatch) {
    const n = Number(durationMatch[1]);
    duration = /month|mahine/.test(durationMatch[2]) ? n * 30 : n;
  }
  const hospitalType = /govt|government|sarkari/.test(lower)
    ? 'GOVERNMENT'
    : /trust|charitable/.test(lower)
      ? 'TRUST_CHARITABLE'
      : /private/.test(lower)
        ? 'PRIVATE'
        : 'NOT_SURE';
  const roomCategory = /icu/.test(lower)
    ? 'ICU'
    : /deluxe/.test(lower)
      ? 'DELUXE_ROOM'
      : /private room|private ward/.test(lower)
        ? 'PRIVATE_ROOM'
        : /general ward|general/.test(lower)
          ? 'GENERAL_WARD'
          : /shared/.test(lower)
            ? 'SHARED_ROOM'
            : 'NOT_APPLICABLE';
  const category = /knee|hip|surgery|cataract|appendec|gallbladder|angioplasty/.test(lower)
    ? 'SURGERY_PROCEDURES'
    : /dental|root canal|tooth|braces|crown/.test(lower)
      ? 'DENTAL'
      : /physio|rehab/.test(lower)
        ? 'REHABILITATION'
        : /maternity|delivery|c-section|pregnan/.test(lower)
          ? 'MATERNITY'
          : /mri|ct scan|blood|test|x-ray|ultrasound/.test(lower)
            ? 'DIAGNOSTICS'
            : /eye|vision/.test(lower)
              ? 'EYE_CARE'
              : /home nursing|home care/.test(lower)
                ? 'HOME_HEALTHCARE'
                : 'CONSULTATION';

  return {
    serviceName: prompt.slice(0, 80),
    category,
    city: cityMatch ? cityMatch[1].charAt(0).toUpperCase() + cityMatch[1].slice(1) : defaultCity,
    hospitalType,
    roomCategory,
    duration,
    suggestedExpenseCategories: ['Consultation', 'Diagnostics', 'Medicines', 'Other'],
    missingInformation: !cityMatch && !defaultCity ? ['City'] : [],
    clarificationQuestion:
      hospitalType === 'NOT_SURE'
        ? 'Do you have a preferred hospital type (Government, Private, or Trust)?'
        : null,
  };
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (Devanagari)',
  bn: 'Bengali',
  mr: 'Marathi',
  ta: 'Tamil',
};

export async function runAiAssistedEstimate(input: {
  prompt: string;
  city?: string;
  hospitalType?: string;
  roomCategory?: string;
  language?: string;
}): Promise<AiHealthcareEstimateResult> {
  const defaultCity = input.city?.trim() || 'Bhopal';
  const langCode = (input.language || 'en').toLowerCase();
  const langName = LANGUAGE_NAMES[langCode] || 'English';

  const cfg = env.llm;
  const useLiveLlm = cfg.configured && !env.isTest;
  let extracted = deterministicExtractFallback(input.prompt, defaultCity);
  let aiModel = 'deterministic-fallback';

  // Stage 1: Use OpenRouter to extract structured intent (never prices!)
  let extractionSucceeded = false;
  if (useLiveLlm) {
    try {
      const extractionPrompt = `Extract healthcare cost estimation parameters from the user's message.
Do NOT invent any prices, rupee amounts, or medical diagnoses.
Return STRICT JSON ONLY with these exact keys:
{
  "serviceName": "short treatment/service name",
  "category": one of ["CONSULTATION","SURGERY_PROCEDURES","HOSPITALIZATION","DIAGNOSTICS","MEDICINES","REHABILITATION","DENTAL","EYE_CARE","MATERNITY","HOME_HEALTHCARE","OTHER"],
  "city": "city name or empty string",
  "hospitalType": one of ["GOVERNMENT","PRIVATE","TRUST_CHARITABLE","NOT_SURE"],
  "roomCategory": one of ["GENERAL_WARD","SHARED_ROOM","PRIVATE_ROOM","DELUXE_ROOM","ICU","NOT_APPLICABLE"],
  "duration": integer number of days or null,
  "suggestedExpenseCategories": ["array of relevant cost category labels without prices"],
  "missingInformation": ["missing details like room category or hospital type"],
  "clarificationQuestion": "one short helpful question in ${langName} or null"
}`;
      const llmExtract = await generateLlmResponse(
        [{ role: 'user', content: input.prompt }],
        extractionPrompt,
      );
      aiModel = llmExtract.model;
      extractionSucceeded = true;
      const parsedJson = extractJsonBlock(llmExtract.content);
      if (parsedJson) {
        const validated = aiExtractionSchema.safeParse(parsedJson);
        if (validated.success) {
          extracted = {
            ...validated.data,
            city: validated.data.city || defaultCity,
            hospitalType: input.hospitalType || validated.data.hospitalType,
            roomCategory: input.roomCategory || validated.data.roomCategory,
          };
        }
      }
    } catch {
      // Keep deterministic fallback extraction so DB lookup & response still work gracefully
    }
  }

  // Stage 2: Authoritative database pricing lookup (LLM never supplies prices!)
  const quickResult = await calculateQuickEstimate({
    serviceName: extracted.serviceName,
    category: extracted.category,
    city: extracted.city || defaultCity,
    hospitalType: extracted.hospitalType,
    roomCategory: extracted.roomCategory,
    duration: extracted.duration,
  });

  // Build authoritative explanation strictly from DB result
  let explanation = quickResult.available
    ? `Found ${quickResult.sourceInformation.length} pricing record(s) for ${quickResult.serviceName} in ${quickResult.city} (${quickResult.estimateStatus.replace(/_/g, ' ')}). Estimated range: ₹${quickResult.minimumCost?.toLocaleString('en-IN')} – ₹${quickResult.maximumCost?.toLocaleString('en-IN')}. Confirm all inclusions directly with the hospital.`
    : MISSING_PRICING_MESSAGE;

  // Stage 3: Use OpenRouter to write a clear, safe, localized explanation grounded ONLY in quickResult
  if (useLiveLlm && extractionSucceeded) {
    try {
      const groundingContext = JSON.stringify({
        serviceName: quickResult.serviceName,
        city: quickResult.city,
        hospitalType: quickResult.hospitalType,
        roomCategory: quickResult.roomCategory,
        available: quickResult.available,
        estimateStatus: quickResult.estimateStatus,
        minimumCostINR: quickResult.minimumCost,
        maximumCostINR: quickResult.maximumCost,
        costComponents: quickResult.costComponents,
        excludedExpenses: quickResult.excludedExpenses,
        suggestedExpenseCategories: extracted.suggestedExpenseCategories,
        missingInformation: extracted.missingInformation,
      });

      const explainPrompt = `You are MedOnly's Healthcare Cost Planning Assistant.
Respond in ${langName} in 3-5 concise sentences.
STRICT RULES:
1. NEVER invent, guess, or estimate ANY rupee amount not present in the JSON below.
2. If "available" is false, clearly state: "${MISSING_PRICING_MESSAGE}" and list relevant expense categories without prices.
3. Never diagnose diseases, prescribe medicines, or recommend a procedure as medically necessary.
4. Explain what is included, what might be excluded, and what the patient should confirm with the hospital.
5. Keep all numeric figures strictly equal to the JSON data.

AUTHORITATIVE_PRICING_CONTEXT:
${groundingContext}`;

      const llmExplain = await generateLlmResponse(
        [{ role: 'user', content: input.prompt }],
        explainPrompt,
      );
      aiModel = llmExplain.model;
      if (llmExplain.content.trim()) {
        explanation = llmExplain.content.trim();
      }
    } catch {
      // Keep authoritative non-LLM explanation
    }
  }

  return {
    serviceName: quickResult.serviceName,
    category: quickResult.category,
    city: quickResult.city,
    hospitalType: quickResult.hospitalType,
    roomCategory: quickResult.roomCategory,
    duration: extracted.duration,
    currency: 'INR',
    estimateStatus: quickResult.estimateStatus,
    costRange: {
      minimum: quickResult.minimumCost,
      maximum: quickResult.maximumCost,
    },
    costBreakdown: quickResult.costComponents.map((c) => ({
      category: c.label || c.name,
      minimum: c.minimumAmount,
      maximum: c.maximumAmount,
      source: c.source,
      confidence: c.confidence,
    })),
    suggestedExpenseCategories:
      extracted.suggestedExpenseCategories.length > 0
        ? extracted.suggestedExpenseCategories
        : ['Consultation', 'Diagnostics', 'Medicines', 'Other'],
    excludedExpenses: quickResult.excludedExpenses,
    missingInformation: extracted.missingInformation,
    clarificationQuestion: extracted.clarificationQuestion,
    explanation,
    sourceInformation: quickResult.sourceInformation,
    aiProvider: cfg.configured ? cfg.provider : 'unconfigured',
    aiModel,
    disclaimer: HEALTHCARE_COST_DISCLAIMER,
  };
}

export function serializeEstimate(doc: IHealthcareEstimate): HealthcareEstimateSummary {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    mode: doc.mode,
    serviceName: doc.serviceName,
    category: doc.category,
    city: doc.city,
    hospitalId: doc.hospitalId ? doc.hospitalId.toString() : null,
    hospitalName: doc.hospitalName ?? null,
    hospitalType: doc.hospitalType,
    roomCategory: doc.roomCategory,
    duration: doc.duration ?? null,
    currency: doc.currency || 'INR',
    items: doc.items || [],
    subtotal: doc.subtotal,
    discount: doc.discount,
    confirmedInsuranceCoverage: doc.confirmedInsuranceCoverage,
    netEstimatedCost: doc.netEstimatedCost,
    outOfPocketEstimate: doc.outOfPocketEstimate,
    minimumEstimate: doc.minimumEstimate ?? null,
    maximumEstimate: doc.maximumEstimate ?? null,
    estimateStatus: doc.estimateStatus,
    dataSources: doc.dataSources || [],
    excludedExpenses: doc.excludedExpenses || [],
    missingInformation: doc.missingInformation || [],
    aiExplanation: doc.aiExplanation ?? null,
    disclaimer: HEALTHCARE_COST_DISCLAIMER,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
