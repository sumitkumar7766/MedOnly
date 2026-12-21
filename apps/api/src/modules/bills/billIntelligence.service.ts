import type { BillChargeCategory } from '@medonly/shared-types';

const CATEGORY_RULES: Array<[BillChargeCategory, string[]]> = [
  ['ICU', ['icu', 'intensive care', 'ccu', 'nicu', 'picu']],
  ['ROOM_CHARGES', ['room', 'ward', 'bed charge', 'deluxe', 'suite', 'accommodation']],
  ['OPERATION_THEATRE', ['operation theatre', 'ot charge', 'theatre']],
  ['ANESTHESIA', ['anesthesia', 'anaesthesia', 'anesthetist']],
  ['SURGERY', ['surgery', 'surgical', 'laparoscop', 'angioplasty', 'replacement']],
  ['DOCTOR_FEES', ['doctor fee', 'surgeon fee', 'specialist fee', 'visit fee', 'physician fee']],
  ['CONSULTATION', ['consultation', 'opd', 'consult']],
  ['NURSING_CHARGES', ['nursing', 'nurse']],
  ['IMAGING', ['mri', 'ct scan', 'x-ray', 'xray', 'ultrasound', 'usg', 'ecg', 'echo', 'scan']],
  ['LABORATORY', ['cbc', 'blood', 'lipid', 'thyroid', 'hba1c', 'urine', 'pathology', 'biopsy', 'culture']],
  ['DIAGNOSTIC_TESTS', ['diagnostic', 'test', 'lab']],
  ['PHARMACY', ['pharmacy', 'tablet', 'capsule', 'syrup', 'injection', 'iv fluid']],
  ['MEDICINES', ['medicine', 'medication', 'drug', 'paracetamol', 'antibiotic']],
  ['CONSUMABLES', ['glove', 'syringe', 'gauze', 'bandage', 'cannula', 'mask', 'consumable', 'kit']],
  ['MEDICAL_EQUIPMENT', ['monitor', 'ventilator', 'pump', 'equipment', 'oxygen']],
  ['DISCOUNTS', ['discount', 'concession', 'rebate']],
  ['TAXES', ['gst', 'cgst', 'sgst', 'igst', 'tax']],
  ['PROCEDURES', ['procedure', 'dressing', 'catheter', 'nebuliz']],
];

export interface BillItemForAnalysis {
  id: string;
  originalDescription: string;
  category?: string | null;
  quantity: number | null;
  unitPrice: number | null;
  totalAmount: number | null;
  discount: number | null;
  tax: number | null;
  pageNumber: number | null;
  extractionConfidence: number | null;
}

export interface BillFindingCandidate {
  billItemIds: string[];
  findingType: string;
  severity: 'INFORMATION' | 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
  reason: string;
  evidence: string;
  amountInvolved: number | null;
  detectionMethod: 'DETERMINISTIC' | 'RULE_SIMILARITY';
  confidence: number | null;
  reviewStatus: 'POSSIBLE_DUPLICATE' | 'NEEDS_REVIEW';
  suggestedAction: string;
}

export function classifyCharge(description: string): BillChargeCategory {
  const lowered = description.toLowerCase();
  for (const [category, keywords] of CATEGORY_RULES) {
    if (keywords.some((kw) => lowered.includes(kw))) return category;
  }
  return 'UNCLASSIFIED';
}

export function normalizeDescription(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Token-sort similarity (0–100) using Dice coefficient over character bigrams — no external deps. */
export function tokenSortSimilarity(a: string, b: string): number {
  const normA = a.split(' ').filter(Boolean).sort().join(' ');
  const normB = b.split(' ').filter(Boolean).sort().join(' ');
  if (!normA || !normB) return 0;
  if (normA === normB) return 100;
  if (normA.length < 2 || normB.length < 2) return 0;

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < normA.length - 1; i += 1) {
    const bg = normA.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) ?? 0) + 1);
  }
  let intersection = 0;
  for (let i = 0; i < normB.length - 1; i += 1) {
    const bg = normB.slice(i, i + 2);
    const count = bigramsA.get(bg) ?? 0;
    if (count > 0) {
      intersection += 1;
      bigramsA.set(bg, count - 1);
    }
  }
  const total = normA.length - 1 + (normB.length - 1);
  return Math.round((2 * intersection * 100) / total);
}

export function analyzeBillDeterministic(
  items: BillItemForAnalysis[],
  bill: {
    printedSubtotal: number | null;
    printedTax: number | null;
    printedDiscount: number | null;
    printedTotal: number | null;
    amountPaid: number | null;
    outstandingAmount: number | null;
  },
) {
  const totals = items.map((i) => i.totalAmount).filter((v): v is number => v !== null);
  const calcSubtotal =
    totals.length > 0 ? Math.round(totals.reduce((a, b) => a + b, 0) * 100) / 100 : null;
  const baseForFinal = bill.printedSubtotal ?? calcSubtotal;
  const calcFinal =
    baseForFinal !== null
      ? Math.round((baseForFinal + (bill.printedTax ?? 0) - (bill.printedDiscount ?? 0)) * 100) / 100
      : null;
  const subtotalDiff =
    calcSubtotal !== null && bill.printedSubtotal !== null
      ? Math.round((calcSubtotal - bill.printedSubtotal) * 100) / 100
      : null;
  const finalDiff =
    calcFinal !== null && bill.printedTotal !== null
      ? Math.round((calcFinal - bill.printedTotal) * 100) / 100
      : null;
  const outstandingCalc =
    bill.printedTotal !== null && bill.amountPaid !== null
      ? Math.round((bill.printedTotal - bill.amountPaid) * 100) / 100
      : null;

  let status: 'MATCH' | 'DISCREPANCY' | 'INSUFFICIENT_DATA' = 'MATCH';
  let explanation = 'Available extracted totals match within standard rounding tolerance.';
  if (calcSubtotal === null && bill.printedTotal === null) {
    status = 'INSUFFICIENT_DATA';
    explanation = 'Not enough numeric values are present to verify arithmetic totals.';
  } else if (
    (subtotalDiff !== null && Math.abs(subtotalDiff) > 2) ||
    (finalDiff !== null && Math.abs(finalDiff) > 2)
  ) {
    status = 'DISCREPANCY';
    explanation =
      'Calculated totals differ from printed bill totals beyond rounding tolerance. Please verify discounts, taxes, or missing line items.';
  }

  const findings: BillFindingCandidate[] = [];

  for (const item of items) {
    const category = item.category || classifyCharge(item.originalDescription);
    if (item.totalAmount !== null && item.totalAmount < 0 && category !== 'DISCOUNTS') {
      findings.push({
        billItemIds: [item.id],
        findingType: 'NEGATIVE_VALUE',
        severity: 'MEDIUM',
        description: `Unexpected negative amount on '${item.originalDescription}'.`,
        reason: 'Non-discount line item contains a negative value.',
        evidence: `Amount: ${item.totalAmount}`,
        amountInvolved: item.totalAmount,
        detectionMethod: 'DETERMINISTIC',
        confidence: 1,
        reviewStatus: 'NEEDS_REVIEW',
        suggestedAction: 'Confirm whether this is a refund, adjustment, or extraction error.',
      });
    }
    if (item.quantity !== null && item.unitPrice !== null && item.totalAmount !== null) {
      const expected =
        Math.round((item.quantity * item.unitPrice - (item.discount ?? 0) + (item.tax ?? 0)) * 100) /
        100;
      if (Math.abs(expected - item.totalAmount) > 2) {
        findings.push({
          billItemIds: [item.id],
          findingType: 'ARITHMETIC_MISMATCH',
          severity: 'HIGH',
          description: `Line total mismatch on '${item.originalDescription}'.`,
          reason: 'Quantity × unit price (adjusted for discount/tax) does not match printed total.',
          evidence: `Expected ${expected}, printed ${item.totalAmount}.`,
          amountInvolved: Math.round((item.totalAmount - expected) * 100) / 100,
          detectionMethod: 'DETERMINISTIC',
          confidence: 1,
          reviewStatus: 'NEEDS_REVIEW',
          suggestedAction: 'Verify unit price, pack size, or hidden adjustments with the billing desk.',
        });
      }
    }
    if (item.quantity !== null && item.quantity >= 100) {
      findings.push({
        billItemIds: [item.id],
        findingType: 'HIGH_QUANTITY',
        severity: 'LOW',
        description: `High quantity (${item.quantity}) recorded for '${item.originalDescription}'.`,
        reason:
          'Large quantities can be legitimate for consumables/tablets or may indicate a decimal extraction error.',
        evidence: `Quantity: ${item.quantity}`,
        amountInvolved: item.totalAmount,
        detectionMethod: 'DETERMINISTIC',
        confidence: 0.9,
        reviewStatus: 'NEEDS_REVIEW',
        suggestedAction: 'Confirm the billed unit and quantity against the original invoice.',
      });
    }
    if (category === 'UNCLASSIFIED') {
      findings.push({
        billItemIds: [item.id],
        findingType: 'UNCLASSIFIED_ITEM',
        severity: 'INFORMATION',
        description: `Item '${item.originalDescription}' could not be automatically categorized.`,
        reason: 'Description did not match a standard billing category rule.',
        evidence: `Original text: '${item.originalDescription}'`,
        amountInvolved: item.totalAmount,
        detectionMethod: 'DETERMINISTIC',
        confidence: 0.6,
        reviewStatus: 'NEEDS_REVIEW',
        suggestedAction: 'Review and assign the appropriate category manually.',
      });
    }
    if (item.extractionConfidence !== null && item.extractionConfidence < 0.7) {
      findings.push({
        billItemIds: [item.id],
        findingType: 'LOW_CONFIDENCE',
        severity: 'LOW',
        description: `Low extraction confidence for '${item.originalDescription}'.`,
        reason: 'Automated OCR confidence score fell below 70%.',
        evidence: `Confidence: ${Math.round(item.extractionConfidence * 1000) / 10}%`,
        amountInvolved: item.totalAmount,
        detectionMethod: 'DETERMINISTIC',
        confidence: item.extractionConfidence,
        reviewStatus: 'NEEDS_REVIEW',
        suggestedAction: 'Compare this row against the uploaded bill image or PDF.',
      });
    }
  }

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      const normA = normalizeDescription(a.originalDescription);
      const normB = normalizeDescription(b.originalDescription);
      if (!normA || !normB) continue;
      const similarity = tokenSortSimilarity(normA, normB);
      const sameAmount =
        a.totalAmount !== null &&
        b.totalAmount !== null &&
        Math.abs(a.totalAmount - b.totalAmount) <= 0.01;
      const sameQty = a.quantity === b.quantity;
      if (similarity >= 88 && sameAmount && sameQty) {
        findings.push({
          billItemIds: [a.id, b.id],
          findingType: 'POSSIBLE_DUPLICATE',
          severity: 'MEDIUM',
          description: `Possible duplicate entry: '${a.originalDescription}'.`,
          reason:
            'Similar description, identical quantity, and matching total amount appear more than once. Repeated charges can be legitimate on different dates or sessions.',
          evidence: `Similarity: ${similarity}%, amount: ${a.totalAmount}, pages: ${a.pageNumber ?? '?'} & ${b.pageNumber ?? '?'}`,
          amountInvolved: a.totalAmount,
          detectionMethod: 'RULE_SIMILARITY',
          confidence: Math.round(similarity) / 100,
          reviewStatus: 'POSSIBLE_DUPLICATE',
          suggestedAction: 'Verify service dates and timestamps with the hospital billing department.',
        });
      }
    }
  }

  return {
    arithmeticValidation: {
      calculatedSubtotal: calcSubtotal,
      printedSubtotal: bill.printedSubtotal,
      subtotalDifference: subtotalDiff,
      calculatedFinalAmount: calcFinal,
      printedFinalAmount: bill.printedTotal,
      finalDifference: finalDiff,
      outstandingCalculated: outstandingCalc,
      printedOutstanding: bill.outstandingAmount,
      status,
      explanation,
    },
    findings,
  };
}
