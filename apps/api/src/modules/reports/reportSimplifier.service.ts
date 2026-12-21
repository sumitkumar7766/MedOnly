import { z } from 'zod';
import type {
  MedicalReportCostLineItem,
  MedicalReportCostSummary,
  MedicalReportStructuredAnalysis,
  MedicalReportSummary,
} from '@medonly/shared-types';
import { MedicineProductModel } from '../../models/Medicine.model';
import { DiagnosticCostRecordModel, DiagnosticTestModel } from '../../models/Diagnostic.model';
import { TreatmentModel } from '../../models/Treatment.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import type { IMedicalReport } from '../../models/MedicalReport.model';
import { generateLlmResponse } from '../ai/llm.service';
import { evaluateSafety } from '../ai/safety.service';
import { env } from '../../config/environment';

export const REPORT_SIMPLIFIER_DISCLAIMER =
  'This explanation is for educational understanding only — NOT a medical diagnosis, prescription, or substitute for your doctor. Do not stop, change, or substitute prescribed medicines or treatments without consulting your qualified healthcare provider.';

export const REPORT_COST_DISCLAIMER =
  'Cost estimates are strictly for financial planning based on documented items and available database records. Demo prices and verified prices are tracked separately. Confirm all final charges with your hospital, lab, or pharmacy.';

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'simple English',
  hi: 'simple everyday Hindi (Devanagari script)',
  bn: 'simple everyday Bengali',
  mr: 'simple everyday Marathi',
  ta: 'simple everyday Tamil',
};

const structuredAnalysisZod = z.object({
  reportOverview: z.object({
    reportTitle: z.string().default('Medical Report'),
    reportCategory: z.string().default('General Medical Report'),
    facilityName: z.string().nullable().optional().default(null),
    patientName: z.string().nullable().optional().default(null),
    reportDate: z.string().nullable().optional().default(null),
    doctorName: z.string().nullable().optional().default(null),
    summary: z.string().default(''),
    pageCount: z.number().nullable().optional().default(null),
  }),
  symptomsMentioned: z
    .array(
      z.object({
        symptom: z.string(),
        source: z.enum(['PATIENT_REPORTED', 'DOCTOR_DOCUMENTED']).default('DOCTOR_DOCUMENTED'),
      }),
    )
    .default([]),
  documentedDiagnosis: z.array(z.string()).default([]),
  medicalFindings: z
    .array(
      z.object({
        finding: z.string(),
        findingType: z.enum(['ABNORMAL', 'NORMAL', 'UNCERTAIN']).default('UNCERTAIN'),
        simpleExplanation: z.string(),
      }),
    )
    .default([]),
  testResults: z
    .array(
      z.object({
        testName: z.string(),
        value: z.string(),
        unit: z.string().nullable().optional().default(null),
        referenceRange: z.string().nullable().optional().default(null),
        reportedStatus: z.string().nullable().optional().default(null),
        outsideReferenceRange: z.boolean().nullable().optional().default(null),
        simpleExplanation: z.string(),
      }),
    )
    .default([]),
  prescribedMedicines: z
    .array(
      z.object({
        name: z.string(),
        brandName: z.string().nullable().optional().default(null),
        genericName: z.string().nullable().optional().default(null),
        strength: z.string().nullable().optional().default(null),
        dosageForm: z.string().nullable().optional().default(null),
        frequency: z.string().nullable().optional().default(null),
        duration: z.string().nullable().optional().default(null),
        timing: z.string().nullable().optional().default(null),
        instructions: z.string().nullable().optional().default(null),
        needsConfirmation: z.boolean().optional().default(false),
      }),
    )
    .default([]),
  doctorInstructions: z.array(z.string()).default([]),
  recommendedTests: z
    .array(
      z.object({
        testName: z.string(),
        purpose: z.string(),
        status: z
          .enum(['ORDERED', 'SUGGESTED_FOR_DISCUSSION', 'MENTIONED'])
          .default('MENTIONED'),
        timing: z.string().nullable().optional().default(null),
        preparation: z.string().nullable().optional().default(null),
      }),
    )
    .default([]),
  followUpAppointments: z
    .array(
      z.object({
        detail: z.string(),
        isExactDate: z.boolean().default(false),
        doctorOrSpeciality: z.string().nullable().optional().default(null),
      }),
    )
    .default([]),
  precautions: z
    .array(
      z.object({
        instruction: z.string(),
        source: z.enum(['DOCTOR_DOCUMENTED', 'GENERAL_EDUCATIONAL']).default('GENERAL_EDUCATIONAL'),
      }),
    )
    .default([]),
  uncertainFields: z.array(z.string()).default([]),
  missingInformation: z.array(z.string()).default([]),
  questionsForDoctor: z.array(z.string()).default([]),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractJson(raw: string): Record<string, unknown> | null {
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

export function detectReportCategory(text: string): string {
  const t = text.toLowerCase();
  if (/\bcbc\b|complete blood count|haemoglobin|hemoglobin|platelet|wbc|rbc/.test(t)) return 'CBC / Blood Test Report';
  if (/\blft\b|liver function|bilirubin|\bsgpt\b|\bsgot\b|\bast\b|\balt\b/.test(t)) return 'LFT Report';
  if (/\bkft\b|kidney function|renal|creatinine|urea/.test(t)) return 'KFT Report';
  if (/lipid profile|cholesterol|triglyceride|hdl|ldl/.test(t)) return 'Lipid Profile Report';
  if (/thyroid|tsh|\bt3\b|\bt4\b/.test(t)) return 'Thyroid Report';
  if (/hba1c|fasting blood sugar|glucose|diabetes/.test(t)) return 'Diabetes Report';
  if (/urine|urinalysis/.test(t)) return 'Urine Test Report';
  if (/\bmri\b/.test(t)) return 'MRI Report';
  if (/\bct scan\b|computed tomography/.test(t)) return 'CT Scan Report';
  if (/x-?ray|radiograph/.test(t)) return 'X-Ray Report';
  if (/ultrasound|sonography|\busg\b/.test(t)) return 'Ultrasound Report';
  if (/echocardiogra|\becho\b/.test(t)) return 'Echocardiography Report';
  if (/\becg\b|electrocardiogram/.test(t)) return 'ECG Report';
  if (/biopsy|histopath|pathology/.test(t)) return 'Pathology / Biopsy Report';
  if (/discharge summary/.test(t)) return 'Discharge Summary';
  if (/prescription|\brx\b|tab\.|cap\./.test(t)) return 'Doctor Prescription';
  if (/surgery|operative note/.test(t)) return 'Surgery Report';
  if (/vaccine|vaccination|immunization/.test(t)) return 'Vaccination Record';
  return 'Medical Report';
}

function buildPlainTextNarration(a: MedicalReportStructuredAnalysis): string {
  const parts: string[] = [];
  if (a.emergencyDetected && a.emergencyNotice) {
    parts.push(`URGENT WARNING: ${a.emergencyNotice}`);
  }
  parts.push(`${a.reportOverview.reportTitle}. ${a.reportOverview.summary}`);
  if (a.symptomsMentioned.length > 0) {
    parts.push(`Symptoms mentioned: ${a.symptomsMentioned.map((s) => s.symptom).join(', ')}.`);
  } else {
    parts.push('No symptoms were explicitly mentioned in this report.');
  }
  if (a.documentedDiagnosis.length > 0) {
    parts.push(`Documented diagnosis or impression: ${a.documentedDiagnosis.join('; ')}.`);
  }
  if (a.testResults.length > 0) {
    parts.push(
      `Test results: ${a.testResults
        .map((r) => `${r.testName}: ${r.value}${r.unit ? ` ${r.unit}` : ''}. ${r.simpleExplanation}`)
        .join(' ')}`,
    );
  }
  if (a.prescribedMedicines.length > 0) {
    parts.push(
      `Medicines documented: ${a.prescribedMedicines
        .map((m) => `${m.name}${m.strength ? ` ${m.strength}` : ''}${m.frequency ? `, ${m.frequency}` : ''}`)
        .join('; ')}. Do not change prescribed medicines without consulting your doctor or pharmacist.`,
    );
  }
  if (a.recommendedTests.length > 0) {
    parts.push(`Recommended tests: ${a.recommendedTests.map((t) => t.testName).join(', ')}.`);
  }
  if (a.followUpAppointments.length > 0) {
    parts.push(`Follow-up: ${a.followUpAppointments.map((f) => f.detail).join('; ')}.`);
  }
  if (a.questionsForDoctor.length > 0) {
    parts.push(`Questions to ask your doctor: ${a.questionsForDoctor.join(' ')}`);
  }
  parts.push(a.disclaimer);
  return parts.join('\n\n');
}

function deterministicFallbackAnalysis(
  text: string,
  title: string,
  reportType: string,
  pageCount: number | null,
): MedicalReportStructuredAnalysis {
  const safety = evaluateSafety(text);
  const detectedCategory = reportType && reportType !== 'AUTO_DETECT' ? reportType : detectReportCategory(text);

  // Extract basic numeric lab lines (e.g., "Hemoglobin: 11.2 g/dL (Ref: 13.0 - 17.0)")
  const testResults: MedicalReportStructuredAnalysis['testResults'] = [];
  const lineMatches = text.split(/\r?\n/).slice(0, 60);
  for (const line of lineMatches) {
    const m = line.match(/^([A-Za-z][A-Za-z0-9\s/-]{2,35})[:\-]\s*([0-9]+(?:\.[0-9]+)?)\s*([A-Za-z/%µ]+)?(?:\s*\(?(?:ref(?:erence)?[:\s]*)?([0-9.]+\s*[-–]\s*[0-9.]+)\)?)?/i);
    if (m) {
      const testName = m[1].trim();
      const value = m[2].trim();
      const unit = m[3]?.trim() || null;
      const refRange = m[4]?.trim() || null;
      let outside: boolean | null = null;
      if (refRange) {
        const bounds = refRange.split(/[-–]/).map((n) => Number(n.trim()));
        const v = Number(value);
        if (bounds.length === 2 && Number.isFinite(v) && Number.isFinite(bounds[0]) && Number.isFinite(bounds[1])) {
          outside = v < bounds[0] || v > bounds[1];
        }
      }
      testResults.push({
        testName,
        value,
        unit,
        referenceRange: refRange,
        reportedStatus: outside === true ? 'Outside printed range' : outside === false ? 'Within printed range' : null,
        outsideReferenceRange: outside,
        simpleExplanation:
          outside === true
            ? `${testName} is listed outside the reference range printed on this report. Please ask your doctor what this means for you.`
            : `${testName} is recorded as ${value}${unit ? ` ${unit}` : ''}. Discuss with your doctor in the context of your overall health.`,
      });
    }
  }

  return {
    reportOverview: {
      reportTitle: title,
      reportCategory: detectedCategory,
      facilityName: null,
      patientName: null,
      reportDate: null,
      doctorName: null,
      summary: `Document classified as ${detectedCategory}. ${testResults.length} numeric line(s) extracted for review. Please confirm all findings and values against the original report with your doctor.`,
      pageCount,
    },
    symptomsMentioned: [],
    documentedDiagnosis: [],
    medicalFindings: [],
    testResults,
    prescribedMedicines: [],
    doctorInstructions: [],
    recommendedTests: [],
    followUpAppointments: [],
    precautions: [
      {
        instruction: 'Always review medical reports and any abnormal values directly with your treating doctor.',
        source: 'GENERAL_EDUCATIONAL',
      },
    ],
    uncertainFields: testResults.length === 0 ? ['Structured values could not be automatically parsed — review original report carefully.'] : [],
    missingInformation: ['Doctor name', 'Report date', 'Facility name'],
    questionsForDoctor: [
      'What do these results mean in the context of my overall health?',
      'Are any follow-up tests or appointments needed?',
      'Should I continue my current medicines and routine unchanged?',
    ],
    emergencyDetected: safety.level === 'EMERGENCY',
    emergencyNotice: safety.level === 'EMERGENCY' ? safety.notice : null,
    disclaimer: REPORT_SIMPLIFIER_DISCLAIMER,
  };
}

export async function simplifyMedicalReportText(input: {
  text: string;
  title: string;
  reportType: string;
  language: string;
  userNote?: string | null;
  pageCount?: number | null;
}): Promise<{
  analysis: MedicalReportStructuredAnalysis;
  simplificationText: string;
  aiProvider: string;
  aiModel: string;
}> {
  const safety = evaluateSafety(input.text);
  const langLabel = LANGUAGE_LABELS[(input.language || 'en').toLowerCase()] || LANGUAGE_LABELS.en;
  const fallback = deterministicFallbackAnalysis(
    input.text,
    input.title,
    input.reportType,
    input.pageCount ?? null,
  );

  const cfg = env.llm;
  if (!cfg.configured || env.isTest) {
    return {
      analysis: fallback,
      simplificationText: buildPlainTextNarration(fallback),
      aiProvider: cfg.configured ? cfg.provider : 'unconfigured',
      aiModel: 'deterministic-parser',
    };
  }

  try {
    const systemPrompt = `You are MedOnly's Medical Report Simplifier.
Explain the uploaded medical report in ${langLabel} so an ordinary patient can easily understand it.
CRITICAL SAFETY RULES:
1. NEVER independently diagnose diseases, prescribe medicines, change doses, or suggest stopping/substituting medicines.
2. NEVER invent symptoms, diagnoses, test results, dates, follow-up intervals, doctor names, or reference ranges.
3. Keep all numbers, units, medicine names, and medical identifiers exact and unchanged.
4. Preserve uncertainty words ("suspected", "possible", "probable", "rule out").
5. Distinguish PATIENT_REPORTED vs DOCTOR_DOCUMENTED symptoms, and ORDERED vs SUGGESTED_FOR_DISCUSSION vs MENTIONED tests.
6. Return STRICT JSON ONLY matching this schema:
{
  "reportOverview": { "reportTitle": "", "reportCategory": "", "facilityName": null, "patientName": null, "reportDate": null, "doctorName": null, "summary": "", "pageCount": null },
  "symptomsMentioned": [{ "symptom": "", "source": "PATIENT_REPORTED|DOCTOR_DOCUMENTED" }],
  "documentedDiagnosis": [""],
  "medicalFindings": [{ "finding": "", "findingType": "ABNORMAL|NORMAL|UNCERTAIN", "simpleExplanation": "" }],
  "testResults": [{ "testName": "", "value": "", "unit": null, "referenceRange": null, "reportedStatus": null, "outsideReferenceRange": null, "simpleExplanation": "" }],
  "prescribedMedicines": [{ "name": "", "brandName": null, "genericName": null, "strength": null, "dosageForm": null, "frequency": null, "duration": null, "timing": null, "instructions": null, "needsConfirmation": false }],
  "doctorInstructions": [""],
  "recommendedTests": [{ "testName": "", "purpose": "", "status": "ORDERED|SUGGESTED_FOR_DISCUSSION|MENTIONED", "timing": null, "preparation": null }],
  "followUpAppointments": [{ "detail": "", "isExactDate": false, "doctorOrSpeciality": null }],
  "precautions": [{ "instruction": "", "source": "DOCTOR_DOCUMENTED|GENERAL_EDUCATIONAL" }],
  "uncertainFields": [""],
  "missingInformation": [""],
  "questionsForDoctor": [""]
}`;

    const userContent = `Report Title: ${input.title}
Report Category Hint: ${input.reportType}
Patient Note: ${input.userNote || 'None'}

EXTRACTED_REPORT_TEXT:
${input.text.slice(0, 14000)}`;

    const llmRes = await generateLlmResponse([{ role: 'user', content: userContent }], systemPrompt);
    const parsedJson = extractJson(llmRes.content);
    if (parsedJson) {
      const validated = structuredAnalysisZod.safeParse(parsedJson);
      if (validated.success) {
        const analysis: MedicalReportStructuredAnalysis = {
          ...validated.data,
          reportOverview: {
            ...validated.data.reportOverview,
            reportTitle: validated.data.reportOverview.reportTitle || input.title,
            reportCategory:
              validated.data.reportOverview.reportCategory ||
              (input.reportType !== 'AUTO_DETECT' ? input.reportType : detectReportCategory(input.text)),
            pageCount: input.pageCount ?? validated.data.reportOverview.pageCount ?? null,
          },
          emergencyDetected: safety.level === 'EMERGENCY',
          emergencyNotice: safety.level === 'EMERGENCY' ? safety.notice : null,
          disclaimer: REPORT_SIMPLIFIER_DISCLAIMER,
        };
        return {
          analysis,
          simplificationText: buildPlainTextNarration(analysis),
          aiProvider: cfg.provider,
          aiModel: llmRes.model,
        };
      }
    }
  } catch {
    // Fall back to deterministic extraction safely
  }

  return {
    analysis: fallback,
    simplificationText: buildPlainTextNarration(fallback),
    aiProvider: cfg.provider,
    aiModel: 'deterministic-fallback',
  };
}

/**
 * Authoritative backend cost lookup strictly for medicines & tests DOCUMENTED
 * inside the uploaded report. Never mixes DEMO and VERIFIED totals.
 */
export async function estimateReportCosts(
  analysis: MedicalReportStructuredAnalysis,
  city = 'Bhopal',
): Promise<MedicalReportCostSummary> {
  const items: MedicalReportCostLineItem[] = [];
  const cityRx = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');

  // 1. Medicines lookup (via Medicine Optimizer collection)
  for (const med of analysis.prescribedMedicines) {
    const queryName = (med.genericName || med.name || med.brandName || '').trim();
    if (!queryName) continue;
    const rx = new RegExp(escapeRegex(queryName.split(/\s+/)[0]), 'i');
    const matches = await MedicineProductModel.find({
      isActive: true,
      price: { $ne: null },
      $or: [{ brandName: rx }, { genericName: rx }, { 'activeIngredients.name': rx }],
    })
      .sort({ price: 1 })
      .limit(5)
      .lean();

    if (matches.length === 0) {
      items.push({
        itemName: med.name,
        category: 'MEDICINE',
        strengthOrForm: [med.strength, med.dosageForm].filter(Boolean).join(' ') || null,
        quantity: null,
        unitPriceMin: null,
        unitPriceMax: null,
        totalMin: null,
        totalMax: null,
        currency: 'INR',
        sourceName: null,
        verificationStatus: 'UNAVAILABLE',
        lastUpdatedAt: null,
        available: false,
        note: 'Price information currently unavailable.',
      });
    } else {
      const prices = matches.map((m) => m.price as number);
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      const first = matches[0];
      items.push({
        itemName: med.name,
        category: 'MEDICINE',
        strengthOrForm: [med.strength, med.dosageForm].filter(Boolean).join(' ') || null,
        quantity: first.packSize,
        unitPriceMin: Math.round((min / first.packSize) * 100) / 100,
        unitPriceMax: Math.round((max / first.packSize) * 100) / 100,
        totalMin: min,
        totalMax: max,
        currency: first.currency || 'INR',
        sourceName: first.dataSource || first.provenance?.sourceName || 'MedOnly Catalog',
        verificationStatus: first.provenance?.verificationStatus || (first.isDemo ? 'DEMO_ILLUSTRATIVE' : 'UNVERIFIED'),
        lastUpdatedAt: first.provenance?.lastUpdatedAt || null,
        available: true,
        note: 'Verify exact brand, strength, and formulation with your pharmacist before purchasing.',
      });
    }
  }

  // 2. Recommended diagnostic tests lookup (via Diagnostic Cost Intelligence)
  for (const test of analysis.recommendedTests) {
    const q = test.testName.trim();
    if (!q) continue;
    const rx = new RegExp(escapeRegex(q), 'i');
    const dt = await DiagnosticTestModel.findOne({
      isActive: true,
      $or: [{ name: rx }, { code: rx }],
    }).lean();

    if (dt) {
      const costRecs = await DiagnosticCostRecordModel.find({
        diagnosticTestId: dt._id,
        city: cityRx,
        isActive: true,
      }).lean();
      if (costRecs.length > 0) {
        const min = Math.min(...costRecs.map((c) => c.minimumPrice));
        const max = Math.max(...costRecs.map((c) => c.maximumPrice));
        const primary = costRecs[0];
        items.push({
          itemName: test.testName,
          category: 'DIAGNOSTIC',
          quantity: 1,
          unitPriceMin: min,
          unitPriceMax: max,
          totalMin: min,
          totalMax: max,
          currency: primary.currency || 'INR',
          sourceName: primary.provenance?.sourceName || primary.providerName,
          verificationStatus: primary.provenance?.verificationStatus || primary.pricingType,
          lastUpdatedAt: primary.provenance?.lastUpdatedAt || null,
          available: true,
        });
        continue;
      }
    }

    // Check treatment catalog fallback for imaging/procedures
    const tr = await TreatmentModel.findOne({
      isActive: true,
      $or: [{ name: rx }, { category: rx }],
    }).lean();
    if (tr) {
      const trRecs = await TreatmentCostRecordModel.find({
        treatmentId: tr._id,
        city: cityRx,
        isActive: true,
      }).lean();
      if (trRecs.length > 0) {
        const min = Math.min(...trRecs.map((c) => c.minimumCost));
        const max = Math.max(...trRecs.map((c) => c.maximumCost));
        const primary = trRecs[0];
        items.push({
          itemName: test.testName,
          category: 'PROCEDURE',
          quantity: 1,
          unitPriceMin: min,
          unitPriceMax: max,
          totalMin: min,
          totalMax: max,
          currency: primary.currency || 'INR',
          sourceName: primary.provenance?.sourceName || 'MedOnly Catalog',
          verificationStatus: primary.provenance?.verificationStatus || primary.pricingType,
          lastUpdatedAt: primary.provenance?.lastUpdatedAt || null,
          available: true,
        });
        continue;
      }
    }

    items.push({
      itemName: test.testName,
      category: 'DIAGNOSTIC',
      quantity: 1,
      unitPriceMin: null,
      unitPriceMax: null,
      totalMin: null,
      totalMax: null,
      currency: 'INR',
      sourceName: null,
      verificationStatus: 'UNAVAILABLE',
      lastUpdatedAt: null,
      available: false,
      note: 'Price information currently unavailable.',
    });
  }

  let medicineTotalMin = 0;
  let medicineTotalMax = 0;
  let diagnosticTotalMin = 0;
  let diagnosticTotalMax = 0;
  let procedureTotalMin = 0;
  let procedureTotalMax = 0;
  let consultationTotalMin = 0;
  let consultationTotalMax = 0;
  let otherTotalMin = 0;
  let otherTotalMax = 0;

  let verifiedMin = 0;
  let verifiedMax = 0;
  let demoMin = 0;
  let demoMax = 0;
  let hasVerifiedPrices = false;
  let hasDemoPrices = false;

  for (const it of items) {
    if (!it.available || it.totalMin === null || it.totalMax === null) continue;
    const isDemo = it.verificationStatus === 'DEMO_ILLUSTRATIVE';
    if (isDemo) {
      hasDemoPrices = true;
      demoMin += it.totalMin;
      demoMax += it.totalMax;
    } else if (it.verificationStatus === 'VERIFIED' || it.verificationStatus === 'HOSPITAL_PUBLISHED') {
      hasVerifiedPrices = true;
      verifiedMin += it.totalMin;
      verifiedMax += it.totalMax;
    }

    if (it.category === 'MEDICINE') {
      medicineTotalMin += it.totalMin;
      medicineTotalMax += it.totalMax;
    } else if (it.category === 'DIAGNOSTIC') {
      diagnosticTotalMin += it.totalMin;
      diagnosticTotalMax += it.totalMax;
    } else if (it.category === 'PROCEDURE') {
      procedureTotalMin += it.totalMin;
      procedureTotalMax += it.totalMax;
    } else if (it.category === 'CONSULTATION') {
      consultationTotalMin += it.totalMin;
      consultationTotalMax += it.totalMax;
    } else {
      otherTotalMin += it.totalMin;
      otherTotalMax += it.totalMax;
    }
  }

  return {
    city,
    currency: 'INR',
    items,
    medicineTotalMin: Math.round(medicineTotalMin * 100) / 100,
    medicineTotalMax: Math.round(medicineTotalMax * 100) / 100,
    diagnosticTotalMin: Math.round(diagnosticTotalMin * 100) / 100,
    diagnosticTotalMax: Math.round(diagnosticTotalMax * 100) / 100,
    procedureTotalMin: Math.round(procedureTotalMin * 100) / 100,
    procedureTotalMax: Math.round(procedureTotalMax * 100) / 100,
    consultationTotalMin: Math.round(consultationTotalMin * 100) / 100,
    consultationTotalMax: Math.round(consultationTotalMax * 100) / 100,
    otherTotalMin: Math.round(otherTotalMin * 100) / 100,
    otherTotalMax: Math.round(otherTotalMax * 100) / 100,
    overallVerifiedMin: hasVerifiedPrices ? Math.round(verifiedMin * 100) / 100 : null,
    overallVerifiedMax: hasVerifiedPrices ? Math.round(verifiedMax * 100) / 100 : null,
    overallDemoMin: hasDemoPrices ? Math.round(demoMin * 100) / 100 : null,
    overallDemoMax: hasDemoPrices ? Math.round(demoMax * 100) / 100 : null,
    hasDemoPrices,
    hasVerifiedPrices,
    disclaimer: REPORT_COST_DISCLAIMER,
  };
}

export function serializeMedicalReport(doc: IMedicalReport): MedicalReportSummary {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    title: doc.title,
    reportType: doc.reportType,
    files: doc.files || [],
    reportDate: doc.reportDate ? doc.reportDate.toISOString() : null,
    uploadedAt: doc.uploadedAt.toISOString(),
    processingStatus: doc.processingStatus,
    ocrStatus: doc.ocrStatus,
    analysisStatus: doc.analysisStatus,
    selectedLanguage: doc.selectedLanguage || 'en',
    userNote: doc.userNote ?? null,
    extractedTextAvailable: Boolean(doc.extractedText && doc.extractedText.trim().length > 0),
    extractedTextPreview: doc.extractedText ? doc.extractedText.slice(0, 400) : null,
    structuredAnalysis: doc.structuredAnalysis ?? null,
    simplificationText: doc.simplificationText ?? null,
    costEstimate: doc.costEstimate ?? null,
    aiProvider: doc.aiProvider ?? null,
    aiModel: doc.aiModel ?? null,
    errorMessage: doc.errorMessage ?? null,
    isDemo: Boolean(doc.isDemo),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
