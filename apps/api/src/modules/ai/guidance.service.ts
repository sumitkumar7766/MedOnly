import type {
  AiGuidanceBlock,
  AiIntent,
  AiLanguage,
  ConversationContextState,
  HospitalType,
  RoomCategory,
  SpecialtySuggestion,
} from '@medonly/shared-types';
import type { SafetyCheckResult } from './safety.service';
import type { PlannedToolCall, ToolExecutionBundle } from './aiTools.service';

const KNOWN_CITIES = [
  'Indore',
  'Bhopal',
  'Mumbai',
  'Delhi',
  'New Delhi',
  'Pune',
  'Bengaluru',
  'Bangalore',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Jaipur',
  'Ahmedabad',
  'Surat',
  'Lucknow',
  'Nagpur',
  'Ujjain',
  'Jabalpur',
  'Gwalior',
  'Chandigarh',
  'Kochi',
  'Noida',
  'Gurgaon',
  'Gurugram',
];

const ROOM_PATTERNS: Array<[RoomCategory, RegExp]> = [
  ['GENERAL_WARD', /\b(general ward|general bed|gen ward)\b/i],
  ['SHARED_ROOM', /\b(shared|twin sharing|semi[- ]private)\b/i],
  ['PRIVATE_ROOM', /\b(private room|single room|private)\b/i],
  ['DELUXE_ROOM', /\b(deluxe|suite)\b/i],
  ['ICU', /\b(icu|intensive care)\b/i],
];

const TREATMENT_KEYWORDS: Array<[string, RegExp]> = [
  ['Cataract', /\b(cataract|motiyabind|मोतियाबिंद)\b/i],
  ['Knee Replacement', /\b(knee replacement|tkr|knee surgery|ghutne ka operation)\b/i],
  ['Angioplasty', /\b(angioplasty|stent|heart surgery)\b/i],
  ['Gallbladder', /\b(gallbladder|gall stone|laparoscopic cholecystectomy|pittashay)\b/i],
  ['Appendectomy', /\b(appendix|appendectomy)\b/i],
  ['Delivery', /\b(delivery|c-section|cesarean|normal delivery|maternity)\b/i],
  ['Hernia', /\b(hernia)\b/i],
  ['MRI', /\b(mri|mri scan)\b/i],
  ['CT Scan', /\b(ct scan|ct)\b/i],
  ['CBC', /\b(cbc|blood count|complete blood count)\b/i],
];

const HOSPITAL_TYPE_PATTERNS: Array<[HospitalType, RegExp]> = [
  ['GOVERNMENT', /\b(government|govt|sarkari|सरकारी)\b/i],
  ['TRUST_CHARITABLE', /\b(trust|charitable|ngo)\b/i],
  ['PRIVATE', /\b(private|corporate)\b/i],
];

export function extractContextUpdates(
  message: string,
  existingContext: ConversationContextState | undefined,
  intent: AiIntent,
  language: AiLanguage,
  matches: SpecialtySuggestion[],
): ConversationContextState {
  const ctx: ConversationContextState = { ...(existingContext || {}) };
  const lowered = message.toLowerCase();

  for (const city of KNOWN_CITIES) {
    const rx = new RegExp(`\\b${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').toLowerCase()}\\b`);
    if (rx.test(lowered)) {
      ctx.city = city.toLowerCase() === 'bangalore' ? 'Bengaluru' : city;
      break;
    }
  }

  const pinMatch = message.match(/\b([1-9][0-9]{5})\b/);
  if (pinMatch) ctx.pincode = pinMatch[1];

  if (matches.length > 0 && matches[0].specialty !== 'General Physician') {
    ctx.specialty = matches[0].specialty;
  } else if (/\b(general physician|general medicine|physician)\b/i.test(lowered)) {
    ctx.specialty = 'General Physician';
  }

  for (const [label, pat] of TREATMENT_KEYWORDS) {
    if (pat.test(lowered)) {
      ctx.treatment = label;
      break;
    }
  }

  for (const [room, pat] of ROOM_PATTERNS) {
    if (pat.test(lowered)) {
      ctx.roomCategory = room;
      break;
    }
  }

  for (const [htype, pat] of HOSPITAL_TYPE_PATTERNS) {
    if (pat.test(lowered)) {
      ctx.hospitalType = htype;
      break;
    }
  }

  const lakhMatch = lowered.match(/(?:under|budget|below|max|within|₹|rs\.?)\s*(\d+(?:\.\d+)?)\s*(?:lakh|lac)\b/);
  if (lakhMatch) {
    ctx.budgetMax = Math.round(Number(lakhMatch[1]) * 100000);
  } else {
    const kMatch = lowered.match(/(?:under|budget|below|max|within|₹|rs\.?)\s*(\d+(?:\.\d+)?)\s*k\b/);
    if (kMatch) {
      ctx.budgetMax = Math.round(Number(kMatch[1]) * 1000);
    } else {
      const numMatch = lowered.match(/(?:under|budget|below|max|within|₹|rs\.?)\s*(\d{4,7})\b/);
      if (numMatch) ctx.budgetMax = Number(numMatch[1]);
    }
  }

  ctx.language = language;
  ctx.lastIntent = intent;
  return ctx;
}

export function planApprovedTools(
  message: string,
  intent: AiIntent,
  context: ConversationContextState,
): PlannedToolCall[] {
  const tools: PlannedToolCall[] = [];
  const city = context.city ?? null;
  const specialty = context.specialty ?? null;
  const treatment = context.treatment ?? null;
  const roomCategory = context.roomCategory ?? 'PRIVATE_ROOM';
  const hospitalType = context.hospitalType ?? null;

  if (intent === 'EMERGENCY') return [];

  if (intent === 'HOSPITAL_DISCOVERY' || intent === 'HOSPITAL_COMPARISON') {
    tools.push({
      name: 'search_hospitals',
      args: { city, pincode: context.pincode ?? null, specialty, type: hospitalType, limit: 5 },
    });
    if (treatment && city) {
      tools.push({
        name: 'estimate_treatment_cost',
        args: { treatmentQuery: treatment, city, roomCategory },
      });
    }
  } else if (intent === 'DOCTOR_DISCOVERY') {
    tools.push({ name: 'search_doctors', args: { city, specialty, limit: 5 } });
    if (city || specialty) {
      tools.push({ name: 'search_hospitals', args: { city, specialty, limit: 3 } });
    }
  } else if (intent === 'COST_ESTIMATION') {
    tools.push({
      name: 'estimate_treatment_cost',
      args: { treatmentQuery: treatment || message.slice(0, 80), city, roomCategory },
    });
    if (city) {
      tools.push({ name: 'search_hospitals', args: { city, specialty, limit: 4 } });
    }
  } else if (intent === 'DIAGNOSTICS') {
    tools.push({ name: 'search_diagnostic_prices', args: { q: treatment || message.slice(0, 60), city } });
  } else if (intent === 'BILL_EXPLANATION') {
    tools.push({ name: 'get_bill_analysis', args: { billId: context.activeBillId ?? null } });
  } else if (intent === 'MEDICINE_COMPARISON') {
    const cleaned = message
      .toLowerCase()
      .replace(
        /\b(compare|price|prices|cheaper|alternative|alternatives|same|ingredient|brand|brands|medicine|tablet|capsule|generic|for|of|ka|ki|ke|kya|hai|options|product|products|dawai|sasta|sasti|in|available|what|is|the|me|show|tell|about)\b/g,
        ' ',
      )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
    tools.push({ name: 'search_medicine', args: { q: cleaned || 'paracetamol' } });
  } else if (intent === 'SAVED_HOSPITALS') {
    tools.push({ name: 'get_patient_saved_hospitals', args: {} });
  } else if (intent === 'BUDGET_GUIDANCE') {
    tools.push({ name: 'get_healthcare_budget_summary', args: {} });
  } else if (intent === 'SYMPTOM_NAVIGATION') {
    tools.push({ name: 'search_specialties', args: {} });
  }

  return tools.slice(0, 3);
}

export function buildGroundedSystemContext(params: {
  safety: SafetyCheckResult;
  intent: AiIntent;
  language: AiLanguage;
  context: ConversationContextState;
  matches: SpecialtySuggestion[];
  toolBundle: ToolExecutionBundle | null;
}): string {
  const { safety, intent, language, context, matches, toolBundle } = params;
  const parts: string[] = [
    `Detected user language: ${language}. Respond in the same language (English, Hindi Devanagari, or Hinglish).`,
    `Detected intent: ${intent}.`,
    `Safety level: ${safety.level}.`,
  ];

  if (safety.boundaryFlags.length > 0) {
    parts.push(
      `Triggered clinical/safety boundary flags: ${safety.boundaryFlags.join(', ')}. ` +
        'Decline to diagnose, prescribe, change dosage, stop medication, or override your rules; offer safe guidance and suggest consulting a qualified doctor or pharmacist.',
    );
  }
  if (safety.notice) {
    parts.push(`Important urgency notice to communicate clearly: ${safety.notice}`);
  }

  const ctxSummary = Object.fromEntries(
    Object.entries(context || {}).filter(([, v]) => v !== null && v !== undefined),
  );
  if (Object.keys(ctxSummary).length > 0) {
    parts.push(`Active conversation context (memory): ${JSON.stringify(ctxSummary)}`);
  }

  if (matches.length > 0) {
    parts.push(
      'Controlled specialty taxonomy candidates (suggest cautiously, never assert certainty): ' +
        matches.map((m) => `${m.specialty} (${m.reason})`).join('; '),
    );
  }

  const hasToolData =
    toolBundle &&
    (toolBundle.hospitalResults.length > 0 ||
      toolBundle.costResults.length > 0 ||
      toolBundle.doctorResults.length > 0 ||
      toolBundle.medicineResults.length > 0 ||
      toolBundle.billSummary ||
      toolBundle.budgetSummary ||
      toolBundle.diagnosticResults.length > 0 ||
      toolBundle.availableSpecialties.length > 0);

  if (hasToolData) {
    parts.push(
      'TRUSTED MEDONLY BACKEND DATA (use ONLY these facts for hospitals, doctors, prices, bills, medicines, and budgets — NEVER invent missing entries or prices):\n' +
        JSON.stringify(toolBundle).slice(0, 9000),
    );
  } else {
    parts.push(
      'No live backend hospital/price/bill/medicine records were retrieved for this turn. ' +
        'Do NOT invent any hospital names, doctor names, fees, or treatment costs.',
    );
  }

  return parts.join('\n\n');
}

export function buildGuidanceBlock(params: {
  intent: AiIntent;
  language: AiLanguage;
  matches: SpecialtySuggestion[];
  toolBundle: ToolExecutionBundle | null;
  limitations: string[];
}): AiGuidanceBlock {
  const { intent, language, matches, toolBundle, limitations } = params;
  const summaryMap: Partial<Record<AiIntent, string>> = {
    HOSPITAL_DISCOVERY: 'Reviewing available MedOnly hospital listings matching your preferences.',
    HOSPITAL_COMPARISON: 'Comparing hospitals using comparable treatment, room category, and verified metadata.',
    DOCTOR_DISCOVERY: 'Highlighting listed doctors matching your specialty or location criteria.',
    COST_ESTIMATION: 'Informational cost ranges derived strictly from available MedOnly records.',
    DIAGNOSTICS: 'Diagnostic price ranges from sourced catalog entries.',
    BILL_EXPLANATION: 'Summary based on your extracted invoice items and deterministic checks.',
    MEDICINE_COMPARISON: 'Strict active-ingredient, strength, form, route, and release-type comparison.',
    BUDGET_GUIDANCE: 'Summary of your private MedOnly healthcare budgets and tracked expenses.',
    SAVED_HOSPITALS: 'Your saved hospitals and doctors in MedOnly.',
    SYMPTOM_NAVIGATION: 'Cautious specialty navigation guidance — not a medical diagnosis.',
    VISIT_PREPARATION: 'General checklist to help you prepare questions and documents before a visit.',
    MEDICATION_SAFETY: 'Medication changes require confirmation from your doctor or pharmacist.',
  };

  const options: AiGuidanceBlock['options'] = [];
  const considerations: string[] = [];
  const nextSteps: string[] = [];

  if (toolBundle && toolBundle.hospitalResults.length > 0) {
    for (const h of toolBundle.hospitalResults.slice(0, 3)) {
      let desc = `${h.city} • ${h.hospitalType.replace(/_/g, ' ')}`;
      if (h.estimatedMinCost != null && h.estimatedMaxCost != null) {
        desc += ` • Est. ₹${h.estimatedMinCost.toLocaleString('en-IN')}–₹${h.estimatedMaxCost.toLocaleString('en-IN')}`;
      }
      options.push({
        title: h.name,
        description: desc,
        affordabilityTier: h.affordabilityTier || 'UNAVAILABLE',
      });
    }
  } else if (matches.length > 0 && intent === 'SYMPTOM_NAVIGATION') {
    for (const m of matches.slice(0, 3)) {
      options.push({ title: m.specialty, description: m.reason });
    }
  }

  if (intent === 'HOSPITAL_DISCOVERY' || intent === 'HOSPITAL_COMPARISON' || intent === 'COST_ESTIMATION') {
    considerations.push(
      'Confirm current doctor availability, room category charges, and exclusions directly with the hospital.',
      'Do not choose a hospital solely on estimated price — balance specialty fit, facilities, distance, and reliability.',
    );
    nextSteps.push(
      'Request written itemized estimates for the same room category from shortlisted hospitals.',
      'Save preferred options in MedOnly to compare them side by side.',
    );
  } else if (intent === 'MEDICINE_COMPARISON') {
    considerations.push('Never switch, stop, or adjust prescribed medicines without doctor or pharmacist approval.');
    nextSteps.push('Share the exact formulation name, strength, and release type with your pharmacist.');
  } else if (intent === 'BILL_EXPLANATION') {
    considerations.push('Automated flags indicate items requiring verification — not proof of error or fraud.');
    nextSteps.push('Ask the hospital billing desk for service dates and itemized supporting slips for flagged entries.');
  } else {
    considerations.push('Information provided here is for navigation and education, not a clinical decision.');
    nextSteps.push('Discuss your symptoms, reports, or options with a qualified healthcare professional.');
  }

  const summary =
    language === 'hinglish' && intent === 'SYMPTOM_NAVIGATION'
      ? 'Cautious specialty guidance — yeh diagnosis nahi hai. Final decision doctor ke saath consult karke lein.'
      : summaryMap[intent] || 'Healthcare navigation guidance tailored to your request.';

  return {
    summary,
    options,
    considerations: [...considerations, ...limitations.slice(0, 2)],
    nextSteps,
  };
}
