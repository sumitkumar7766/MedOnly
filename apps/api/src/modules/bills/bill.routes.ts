import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import PDFDocument from 'pdfkit';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { env } from '../../config/environment';
import {
  BillAuditLogModel,
  BillFindingModel,
  BillItemModel,
  MedicalBillModel,
} from '../../models/MedicalBill.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import {
  analyzeBillDeterministic,
  classifyCharge,
  normalizeDescription,
} from './billIntelligence.service';
import { generateLlmResponse } from '../ai/llm.service';
import { sanitizeAiOutput } from '../ai/safety.service';
import type { BillChargeCategory } from '@medonly/shared-types';

const router = Router();
router.use(authenticate);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.billMaxFileSizeBytes },
});

const BILL_DISCLAIMER =
  'This is an informational billing analysis generated from extracted data — NOT an official hospital audit, fraud determination, or legal conclusion. Always verify potential discrepancies with the hospital billing department.';

function normalizeDesc(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function classifyRuleBased(description: string): BillChargeCategory {
  const s = description.toLowerCase();
  if (/icu|intensive care|ccu|nicu/.test(s)) return 'ICU';
  if (/room|ward|bed charge|deluxe|suite/.test(s)) return 'ROOM_CHARGES';
  if (/operation theatre|\bot charge\b|theatre/.test(s)) return 'OPERATION_THEATRE';
  if (/anesthe|anaesthe/.test(s)) return 'ANESTHESIA';
  if (/surgery|surgical|angioplasty|replacement|laparoscop/.test(s)) return 'SURGERY';
  if (/doctor fee|surgeon fee|specialist fee|visit fee/.test(s)) return 'DOCTOR_FEES';
  if (/consult|opd/.test(s)) return 'CONSULTATION';
  if (/nursing|nurse/.test(s)) return 'NURSING_CHARGES';
  if (/mri|ct scan|x-?ray|ultrasound|usg|ecg|echo|scan/.test(s)) return 'IMAGING';
  if (/cbc|blood|lipid|thyroid|hba1c|urine|pathology|biopsy/.test(s)) return 'LABORATORY';
  if (/diagnostic|test|lab/.test(s)) return 'DIAGNOSTIC_TESTS';
  if (/pharmacy|tablet|capsule|syrup|injection/.test(s)) return 'PHARMACY';
  if (/medicine|medication|drug|paracetamol/.test(s)) return 'MEDICINES';
  if (/glove|syringe|gauze|bandage|cannula|mask|consumable/.test(s)) return 'CONSUMABLES';
  if (/discount|concession|rebate/.test(s)) return 'DISCOUNTS';
  if (/gst|cgst|sgst|igst|tax/.test(s)) return 'TAXES';
  if (/procedure|dressing|catheter/.test(s)) return 'PROCEDURES';
  return 'UNCLASSIFIED';
}

function validateFileSignature(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  // PDF: %PDF-
  if (buffer.slice(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  // PNG
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // WEBP: RIFF....WEBP
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

function runDeterministicBillAnalysis(
  items: Array<{
    _id: { toString(): string };
    originalDescription: string;
    category: string;
    quantity: number | null;
    unitPrice: number | null;
    totalAmount: number | null;
    discount: number | null;
    tax: number | null;
    pageNumber: number | null;
    extractionConfidence: number | null;
  }>,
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
  const calcSubtotal = totals.length > 0 ? Math.round(totals.reduce((a, b) => a + b, 0) * 100) / 100 : null;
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

  const findings: Array<{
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
  }> = [];

  for (const item of items) {
    const id = item._id.toString();
    if (item.totalAmount !== null && item.totalAmount < 0 && item.category !== 'DISCOUNTS') {
      findings.push({
        billItemIds: [id],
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
      const expected = Math.round((item.quantity * item.unitPrice - (item.discount ?? 0) + (item.tax ?? 0)) * 100) / 100;
      if (Math.abs(expected - item.totalAmount) > 2) {
        findings.push({
          billItemIds: [id],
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
  }

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      const normA = normalizeDesc(a.originalDescription);
      const normB = normalizeDesc(b.originalDescription);
      if (
        normA &&
        normA === normB &&
        a.totalAmount !== null &&
        b.totalAmount !== null &&
        Math.abs(a.totalAmount - b.totalAmount) <= 0.01 &&
        a.quantity === b.quantity
      ) {
        findings.push({
          billItemIds: [a._id.toString(), b._id.toString()],
          findingType: 'POSSIBLE_DUPLICATE',
          severity: 'MEDIUM',
          description: `Possible duplicate entry: '${a.originalDescription}'.`,
          reason:
            'Matching normalized description, quantity, and amount appear multiple times. Repeated charges can be legitimate on different dates or sessions.',
          evidence: `Amount: ${a.totalAmount}, pages: ${a.pageNumber ?? '?'} & ${b.pageNumber ?? '?'}`,
          amountInvolved: a.totalAmount,
          detectionMethod: 'RULE_SIMILARITY',
          confidence: 0.95,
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

function serializeBill(b: Record<string, unknown>) {
  return {
    id: String(b._id),
    originalFileName: b.originalFileName,
    fileType: b.fileType,
    fileSize: b.fileSize,
    pageCount: b.pageCount ?? null,
    billNumber: b.billNumber ?? null,
    invoiceDate: b.invoiceDate ?? null,
    admissionDate: b.admissionDate ?? null,
    dischargeDate: b.dischargeDate ?? null,
    patientName: b.patientName ?? null,
    hospitalName: b.hospitalName ?? null,
    currency: b.currency ?? 'INR',
    printedSubtotal: b.printedSubtotal ?? null,
    printedTax: b.printedTax ?? null,
    printedDiscount: b.printedDiscount ?? null,
    printedTotal: b.printedTotal ?? null,
    amountPaid: b.amountPaid ?? null,
    outstandingAmount: b.outstandingAmount ?? null,
    processingStatus: b.processingStatus,
    ocrProviderUsed: b.ocrProviderUsed ?? null,
    processingError: b.processingError ?? null,
    arithmeticValidation: b.arithmeticValidation ?? null,
    aiExplanation: b.aiExplanation ?? null,
    disclaimer: BILL_DISCLAIMER,
    createdAt: b.createdAt instanceof Date ? b.createdAt.toISOString() : b.createdAt,
    updatedAt: b.updatedAt instanceof Date ? b.updatedAt.toISOString() : b.updatedAt,
  };
}

// 1. Secure upload with magic-byte verification
router.post('/upload', upload.single('file'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) throw new AppError(400, 'A bill document file (PDF, JPG, PNG, or WEBP) is required.');
    if (!ALLOWED_MIME_TYPES.has(req.file.mimetype)) {
      throw new AppError(400, 'Unsupported file MIME type. Allowed: PDF, JPG, PNG, WEBP.');
    }

    const sig = validateFileSignature(req.file.buffer);
    if (!sig) {
      throw new AppError(400, 'Invalid file signature. Uploaded file does not match allowed document formats.');
    }

    const safeFileId = crypto.randomUUID();
    const storageKey = `${req.user!.id}/${safeFileId}.${sig.ext}`;
    const fullPath = path.join(env.billStorageLocalAbsDir, storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, req.file.buffer);

    const sanitizedName = path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);

    const bill = await MedicalBillModel.create({
      userId: req.user!.id,
      originalFileName: sanitizedName || `bill.${sig.ext}`,
      storageKey,
      fileType: sig.mime,
      fileSize: req.file.size,
      processingStatus: 'UPLOADED',
    });

    await BillAuditLogModel.create({
      billId: bill._id,
      userId: req.user!.id,
      action: 'UPLOAD',
      fieldName: 'file',
      previousValue: null,
      newValue: { fileType: sig.mime, fileSize: req.file.size },
    });

    sendSuccess(res, 201, 'Medical bill uploaded securely.', serializeBill(bill.toObject() as unknown as Record<string, unknown>));
  } catch (err) {
    next(err);
  }
});

// 2. List user's bills
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bills = await MedicalBillModel.find({ userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(res, 200, 'Bills retrieved.', {
      items: bills.map((b) => serializeBill(b as unknown as Record<string, unknown>)),
    });
  } catch (err) {
    next(err);
  }
});

// 3. Bill details with items, findings, audit trail
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id }).lean();
    if (!bill) throw new AppError(404, 'Bill not found.');

    const [items, findings, auditLogs] = await Promise.all([
      BillItemModel.find({ billId: bill._id }).sort({ pageNumber: 1, createdAt: 1 }).lean(),
      BillFindingModel.find({ billId: bill._id }).sort({ createdAt: -1 }).lean(),
      BillAuditLogModel.find({ billId: bill._id }).sort({ createdAt: -1 }).limit(50).lean(),
    ]);

    sendSuccess(res, 200, 'Bill details retrieved.', {
      bill: serializeBill(bill as unknown as Record<string, unknown>),
      items: items.map((i) => ({ ...i, id: i._id.toString(), billId: i.billId.toString() })),
      findings: findings.map((f) => ({
        ...f,
        id: f._id.toString(),
        billId: f.billId.toString(),
        createdAt: f.createdAt.toISOString(),
      })),
      auditLogs: auditLogs.map((a) => ({
        id: a._id.toString(),
        action: a.action,
        fieldName: a.fieldName,
        previousValue: a.previousValue,
        newValue: a.newValue,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// 4. Add manual line item (supports honest OCR-unavailable fallback & manual corrections)
const addItemSchema = z.object({
  originalDescription: z.string().trim().min(1).max(300),
  category: z.string().optional(),
  quantity: z.number().min(0).nullable().default(1),
  unit: z.string().max(40).optional(),
  unitPrice: z.number().nullable().default(null),
  totalAmount: z.number().nullable().default(null),
  discount: z.number().min(0).nullable().default(0),
  tax: z.number().min(0).nullable().default(0),
  pageNumber: z.number().int().min(1).nullable().default(1),
});

router.post('/:id/items', validate({ body: addItemSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!bill) throw new AppError(404, 'Bill not found.');

    const category = (req.body.category as BillChargeCategory) || classifyRuleBased(req.body.originalDescription);
    const item = await BillItemModel.create({
      billId: bill._id,
      originalDescription: req.body.originalDescription,
      normalizedDescription: normalizeDesc(req.body.originalDescription),
      category,
      quantity: req.body.quantity,
      unit: req.body.unit,
      unitPrice: req.body.unitPrice,
      totalAmount: req.body.totalAmount,
      discount: req.body.discount,
      tax: req.body.tax,
      pageNumber: req.body.pageNumber,
      extractionConfidence: 1,
      classificationSource: req.body.category ? 'MANUAL' : 'RULE_BASED',
      reviewStatus: 'REVIEWED',
    });

    await BillAuditLogModel.create({
      billId: bill._id,
      userId: req.user!.id,
      action: 'ADD_ITEM',
      fieldName: 'items',
      previousValue: null,
      newValue: { description: item.originalDescription, totalAmount: item.totalAmount },
    });

    sendSuccess(res, 201, 'Bill item added.', { ...item.toObject(), id: item._id.toString() });
  } catch (err) {
    next(err);
  }
});

// 5. Update bill header/totals
const updateBillDetailsSchema = z.object({
  hospitalName: z.string().max(200).nullable().optional(),
  billNumber: z.string().max(100).nullable().optional(),
  invoiceDate: z.string().max(40).nullable().optional(),
  patientName: z.string().max(140).nullable().optional(),
  printedSubtotal: z.number().nullable().optional(),
  printedTax: z.number().nullable().optional(),
  printedDiscount: z.number().nullable().optional(),
  printedTotal: z.number().nullable().optional(),
  amountPaid: z.number().nullable().optional(),
  outstandingAmount: z.number().nullable().optional(),
});

router.patch('/:id/details', validate({ body: updateBillDetailsSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!bill) throw new AppError(404, 'Bill not found.');

    for (const [key, value] of Object.entries(req.body)) {
      const prev = (bill as unknown as Record<string, unknown>)[key];
      if (prev !== value) {
        (bill as unknown as Record<string, unknown>)[key] = value;
        await BillAuditLogModel.create({
          billId: bill._id,
          userId: req.user!.id,
          action: 'MANUAL_CORRECTION',
          fieldName: key,
          previousValue: prev ?? null,
          newValue: value,
        });
      }
    }
    await bill.save();
    sendSuccess(res, 200, 'Bill details updated.', serializeBill(bill.toObject() as unknown as Record<string, unknown>));
  } catch (err) {
    next(err);
  }
});

// 6. Run deterministic arithmetic + duplicate + anomaly analysis
router.post('/:id/analyze', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!bill) throw new AppError(404, 'Bill not found.');

    const items = await BillItemModel.find({ billId: bill._id });
    const result = analyzeBillDeterministic(
      items.map((i) => ({
        id: i._id.toString(),
        originalDescription: i.originalDescription,
        category: i.category,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalAmount: i.totalAmount,
        discount: i.discount,
        tax: i.tax,
        pageNumber: i.pageNumber,
        extractionConfidence: i.extractionConfidence,
      })),
      {
        printedSubtotal: bill.printedSubtotal,
        printedTax: bill.printedTax,
        printedDiscount: bill.printedDiscount,
        printedTotal: bill.printedTotal,
        amountPaid: bill.amountPaid,
        outstandingAmount: bill.outstandingAmount,
      },
    );

    await BillFindingModel.deleteMany({ billId: bill._id });
    const createdFindings = result.findings.length
      ? await BillFindingModel.insertMany(
          result.findings.map((f) => ({ ...f, billId: bill._id })),
        )
      : [];

    bill.arithmeticValidation = result.arithmeticValidation;
    bill.processingStatus = 'ANALYSIS_COMPLETED';
    await bill.save();

    sendSuccess(res, 200, 'Bill analysis completed.', {
      arithmeticValidation: result.arithmeticValidation,
      findings: createdFindings.map((f) => ({
        ...f.toObject(),
        id: f._id.toString(),
        billId: f.billId.toString(),
      })),
      disclaimer: BILL_DISCLAIMER,
    });
  } catch (err) {
    next(err);
  }
});

// 6b. Plain-language AI explanation for an uploaded bill (merged from ai-service /bills/explain)
router.post('/:id/explain', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!bill) throw new AppError(404, 'Bill not found.');

    const [items, findings] = await Promise.all([
      BillItemModel.find({ billId: bill._id }).limit(40).lean(),
      BillFindingModel.find({ billId: bill._id }).limit(20).lean(),
    ]);
    if (items.length === 0) {
      throw new AppError(400, 'No bill items recorded for explanation yet.');
    }

    const summaryLines = items.map(
      (i) => `- ${i.originalDescription} (qty=${i.quantity ?? '-'}, total=${i.totalAmount ?? '-'}, category=${i.category})`,
    );
    const findingLines = findings.map(
      (f) => `- [${f.severity}] ${f.description}: ${f.reason}`,
    );
    const prompt =
      'Explain the following extracted hospital bill data in plain language for the patient. ' +
      'Separate facts from items requiring verification, never declare fraud, and suggest ' +
      'clear questions to ask the billing department.\n\n' +
      `Hospital: ${bill.hospitalName || 'Unknown'}\n` +
      `Arithmetic status: ${bill.arithmeticValidation?.status || 'INSUFFICIENT_DATA'}\n` +
      `Items:\n${summaryLines.join('\n')}\n\n` +
      `Flagged findings:\n${findingLines.length > 0 ? findingLines.join('\n') : 'None'}`;

    const llmRes = await generateLlmResponse([{ role: 'user', content: prompt }]);
    const { content: explanation } = sanitizeAiOutput(llmRes.content, 'NORMAL');
    bill.aiExplanation = explanation;
    await bill.save();

    sendSuccess(res, 200, 'Bill explanation generated.', {
      explanation,
      model: llmRes.model,
      disclaimer: BILL_DISCLAIMER,
    });
  } catch (err) {
    next(err);
  }
});

// 7. Review finding status (human review only)
const reviewFindingSchema = z.object({
  reviewStatus: z.enum(['POSSIBLE_DUPLICATE', 'NEEDS_REVIEW', 'CONFIRMED_DUPLICATE', 'NOT_DUPLICATE']),
});

router.patch(
  '/:id/findings/:findingId/review',
  validate({ body: reviewFindingSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id });
      if (!bill) throw new AppError(404, 'Bill not found.');

      const finding = await BillFindingModel.findOne({ _id: req.params.findingId, billId: bill._id });
      if (!finding) throw new AppError(404, 'Finding not found.');

      const prevStatus = finding.reviewStatus;
      finding.reviewStatus = req.body.reviewStatus;
      await finding.save();

      await BillAuditLogModel.create({
        billId: bill._id,
        userId: req.user!.id,
        action: 'REVIEW_FINDING',
        fieldName: `finding:${finding._id.toString()}`,
        previousValue: prevStatus,
        newValue: finding.reviewStatus,
      });

      sendSuccess(res, 200, 'Finding review status updated.', {
        ...finding.toObject(),
        id: finding._id.toString(),
      });
    } catch (err) {
      next(err);
    }
  },
);

// 8. Downloadable PDF analysis report
router.get('/:id/report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id }).lean();
    if (!bill) throw new AppError(404, 'Bill not found.');

    const [items, findings] = await Promise.all([
      BillItemModel.find({ billId: bill._id }).lean(),
      BillFindingModel.find({ billId: bill._id }).lean(),
    ]);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="medonly-bill-report-${bill._id}.pdf"`);

    const doc = new PDFDocument({ margin: 48 });
    doc.pipe(res);

    doc.fontSize(20).fillColor('#0D9488').text('MedOnly — Medical Bill Analysis Report');
    doc.fontSize(10).fillColor('#64748B').text(`Generated: ${new Date().toISOString()} | Bill Ref: ${bill._id}`);
    doc.moveDown();

    doc.fontSize(13).fillColor('#172B35').text('1. Bill Overview');
    doc.fontSize(10).text(`Hospital: ${bill.hospitalName || 'Not specified'}`);
    doc.text(`Invoice Number: ${bill.billNumber || 'Not specified'} | Date: ${bill.invoiceDate || 'Not specified'}`);
    doc.text(`Printed Subtotal: ₹${bill.printedSubtotal ?? 'N/A'} | Tax: ₹${bill.printedTax ?? 'N/A'} | Discount: ₹${bill.printedDiscount ?? 'N/A'}`);
    doc.text(`Printed Total: ₹${bill.printedTotal ?? 'N/A'} | Paid: ₹${bill.amountPaid ?? 'N/A'} | Outstanding: ₹${bill.outstandingAmount ?? 'N/A'}`);
    doc.moveDown();

    doc.fontSize(13).fillColor('#172B35').text('2. Arithmetic Verification');
    if (bill.arithmeticValidation) {
      doc.fontSize(10).text(`Status: ${bill.arithmeticValidation.status}`);
      doc.text(`Explanation: ${bill.arithmeticValidation.explanation}`);
    } else {
      doc.fontSize(10).text('Analysis has not been run yet.');
    }
    doc.moveDown();

    doc.fontSize(13).fillColor('#172B35').text('3. Itemized Charges');
    if (items.length === 0) {
      doc.fontSize(10).text('No line items recorded.');
    } else {
      for (const item of items) {
        doc
          .fontSize(9)
          .text(
            `• ${item.originalDescription} [${item.category}] | Qty: ${item.quantity ?? '-'} | Unit: ₹${item.unitPrice ?? '-'} | Total: ₹${item.totalAmount ?? '-'}`,
          );
      }
    }
    doc.moveDown();

    doc.fontSize(13).fillColor('#172B35').text('4. Potential Discrepancies Requiring Verification');
    if (findings.length === 0) {
      doc.fontSize(10).text('No automated findings flagged.');
    } else {
      for (const f of findings) {
        doc.fontSize(9).text(`• [${f.severity}] ${f.description} (${f.reviewStatus}) — ${f.reason}`);
      }
    }
    doc.moveDown();

    doc.fontSize(8).fillColor('#64748B').text(`Disclaimer: ${BILL_DISCLAIMER}`);
    doc.end();
  } catch (err) {
    next(err);
  }
});

// 9. Delete bill and private file
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await MedicalBillModel.findOne({ _id: req.params.id, userId: req.user!.id }).select('+storageKey');
    if (!bill) throw new AppError(404, 'Bill not found.');

    if (bill.storageKey) {
      const fullPath = path.join(env.billStorageLocalAbsDir, bill.storageKey);
      await fs.unlink(fullPath).catch(() => undefined);
    }

    await Promise.all([
      BillItemModel.deleteMany({ billId: bill._id }),
      BillFindingModel.deleteMany({ billId: bill._id }),
      BillAuditLogModel.deleteMany({ billId: bill._id }),
      bill.deleteOne(),
    ]);

    sendSuccess(res, 200, 'Medical bill and associated records deleted.');
  } catch (err) {
    next(err);
  }
});

export const billsRouter = router;
