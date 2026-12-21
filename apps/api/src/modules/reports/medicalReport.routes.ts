import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import multer from 'multer';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { aiLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { env } from '../../config/environment';
import { MedicalReportModel } from '../../models/MedicalReport.model';
import { extractDocumentText } from '../bills/ocr.service';
import { generateLlmResponse } from '../ai/llm.service';
import { evaluateSafety } from '../ai/safety.service';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import {
  estimateReportCosts,
  serializeMedicalReport,
  simplifyMedicalReportText,
} from './reportSimplifier.service';

const router = Router();
router.use(authenticate);

const ALLOWED_EXTENSIONS = new Map<string, string>([
  ['application/pdf', 'pdf'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.billMaxFileSizeBytes,
    files: 10,
  },
});

function assertValidObjectId(id: string | string[] | undefined, label = 'report ID'): string {
  const value = Array.isArray(id) ? id[0] : id;
  if (!value || !mongoose.isValidObjectId(value)) {
    throw new AppError(400, `Invalid ${label}.`);
  }
  return value;
}

function validateFileSignature(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  if (buffer.slice(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

const PRIVATE_REPORT_DIR = path.resolve(process.cwd(), 'storage/private-reports');

async function persistPrivateFile(storageKey: string, buffer: Buffer): Promise<boolean> {
  try {
    const target = path.join(PRIVATE_REPORT_DIR, path.basename(storageKey));
    await fs.mkdir(PRIVATE_REPORT_DIR, { recursive: true });
    await fs.writeFile(target, buffer);
    return true;
  } catch {
    // On read-only serverless filesystems (e.g., Vercel), do not crash the request
    return false;
  }
}

async function deletePrivateFiles(storageKeys: string[]): Promise<void> {
  for (const key of storageKeys) {
    try {
      await fs.unlink(path.join(PRIVATE_REPORT_DIR, path.basename(key)));
    } catch {
      // ignore missing file
    }
  }
}

// List authenticated patient's medical reports
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      MedicalReportModel.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MedicalReportModel.countDocuments({ userId: req.user!.id }),
    ]);

    sendSuccess(res, 200, 'Medical reports retrieved.', {
      items: docs.map(serializeMedicalReport),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

// Upload single/multiple files OR submit extracted/pasted text for simplification
router.post(
  '/upload',
  upload.array('files', 10),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const title =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 200)
          : files[0]?.originalname || 'Medical Report';
      const reportType =
        typeof req.body?.reportType === 'string' && req.body.reportType.trim()
          ? req.body.reportType.trim().slice(0, 80)
          : 'AUTO_DETECT';
      const selectedLanguage =
        typeof req.body?.selectedLanguage === 'string' && req.body.selectedLanguage.trim()
          ? req.body.selectedLanguage.trim().toLowerCase()
          : 'en';
      const userNote =
        typeof req.body?.userNote === 'string' && req.body.userNote.trim()
          ? req.body.userNote.trim().slice(0, 600)
          : null;
      const reportText =
        typeof req.body?.reportText === 'string' && req.body.reportText.trim()
          ? req.body.reportText.trim().slice(0, 50000)
          : null;

      if (files.length === 0 && !reportText) {
        throw new AppError(400, 'Upload at least one PDF/image report or paste report text.');
      }

      const fileMetas = [];
      const storageKeys: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const sig = validateFileSignature(f.buffer);
        if (!sig || !ALLOWED_EXTENSIONS.has(sig.mime)) {
          throw new AppError(
            400,
            `Unsupported or corrupted file "${f.originalname}". Only valid PDF, JPG, PNG, and WEBP files are accepted.`,
          );
        }
        const fileId = crypto.randomUUID();
        const sha256 = crypto.createHash('sha256').update(f.buffer).digest('hex');
        const key = `${fileId}.${sig.ext}`;
        await persistPrivateFile(key, f.buffer);
        storageKeys.push(key);
        fileMetas.push({
          fileId,
          originalName: f.originalname.slice(0, 200),
          mimeType: sig.mime,
          sizeBytes: f.size,
          sha256,
          pageNumber: i + 1,
        });
      }

      let ocrStatus: 'PENDING' | 'COMPLETED' | 'LOW_CONFIDENCE' | 'UNAVAILABLE' | 'FAILED' = 'PENDING';
      let extractedText = reportText;
      let errorMessage: string | null = null;

      if (!extractedText && files.length > 0) {
        try {
          const ocr = await extractDocumentText(files[0].buffer, fileMetas[0].mimeType);
          extractedText = ocr.pages.map((p) => p.text).join('\n\n');
          ocrStatus = ocr.pages.some((p) => (p.confidence ?? 1) < 0.65)
            ? 'LOW_CONFIDENCE'
            : 'COMPLETED';
        } catch (err) {
          // Honest state — NEVER fabricate OCR text
          ocrStatus = 'UNAVAILABLE';
          errorMessage =
            err instanceof Error
              ? err.message
              : 'Automated OCR is unavailable on this server. Paste report text to simplify immediately.';
        }
      } else if (extractedText) {
        ocrStatus = 'COMPLETED';
      }

      const doc = await MedicalReportModel.create({
        userId: req.user!.id,
        title,
        reportType,
        files: fileMetas,
        storageKeys,
        uploadedAt: new Date(),
        processingStatus: extractedText ? 'OCR_COMPLETED' : 'NEEDS_REVIEW',
        ocrStatus,
        analysisStatus: 'PENDING',
        selectedLanguage,
        userNote,
        extractedText,
        errorMessage,
      });

      sendSuccess(res, 201, 'Medical report uploaded.', {
        report: serializeMedicalReport(doc),
      });
    } catch (err) {
      next(err);
    }
  },
);

const analyzeSchema = z.object({
  reportText: z.string().trim().min(5).max(50000).optional(),
  selectedLanguage: z.enum(['en', 'hi', 'bn', 'mr', 'ta']).optional(),
  city: z.string().trim().min(2).max(100).optional().default('Bhopal'),
});

// Analyze / simplify report (rate-limited AI + authoritative DB cost lookup)
router.post(
  '/:id/analyze',
  aiLimiter,
  validate({ body: analyzeSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = assertValidObjectId(req.params.id);
      const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
      if (!doc) throw new AppError(404, 'Medical report not found.');

      const textToAnalyze = req.body.reportText || doc.extractedText;
      if (!textToAnalyze || textToAnalyze.trim().length < 5) {
        doc.processingStatus = 'NEEDS_REVIEW';
        doc.analysisStatus = 'NEEDS_REVIEW';
        doc.errorMessage =
          'Automated OCR provider is not configured. Please paste or enter the text from your report to simplify it safely.';
        await doc.save();
        throw new AppError(422, doc.errorMessage);
      }

      const language = req.body.selectedLanguage || doc.selectedLanguage || 'en';
      doc.extractedText = textToAnalyze;
      doc.selectedLanguage = language;
      doc.ocrStatus = doc.ocrStatus === 'UNAVAILABLE' ? 'COMPLETED' : doc.ocrStatus;
      doc.processingStatus = 'ANALYZING';
      doc.errorMessage = null;
      await doc.save();

      const simplified = await simplifyMedicalReportText({
        text: textToAnalyze,
        title: doc.title,
        reportType: doc.reportType,
        language,
        userNote: doc.userNote,
        pageCount: doc.files.length || 1,
      });

      const costEstimate = await estimateReportCosts(simplified.analysis, req.body.city || 'Bhopal');

      doc.structuredAnalysis = simplified.analysis;
      doc.simplificationText = simplified.simplificationText;
      doc.costEstimate = costEstimate;
      doc.aiProvider = simplified.aiProvider;
      doc.aiModel = simplified.aiModel;
      doc.analysisStatus = 'COMPLETED';
      doc.processingStatus = 'COMPLETED';
      if (simplified.analysis.reportOverview.reportCategory && doc.reportType === 'AUTO_DETECT') {
        doc.reportType = simplified.analysis.reportOverview.reportCategory;
      }
      await doc.save();

      sendSuccess(res, 200, 'Medical report simplified.', {
        report: serializeMedicalReport(doc),
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post('/:id/reanalyze', aiLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Medical report not found.');
    if (!doc.extractedText || doc.extractedText.trim().length < 5) {
      throw new AppError(422, 'No extracted report text available to reanalyze.');
    }

    const language =
      typeof req.body?.selectedLanguage === 'string'
        ? req.body.selectedLanguage
        : doc.selectedLanguage;
    const city = typeof req.body?.city === 'string' ? req.body.city : 'Bhopal';

    const simplified = await simplifyMedicalReportText({
      text: doc.extractedText,
      title: doc.title,
      reportType: doc.reportType,
      language,
      userNote: doc.userNote,
      pageCount: doc.files.length || 1,
    });
    const costEstimate = await estimateReportCosts(simplified.analysis, city);

    doc.selectedLanguage = language;
    doc.structuredAnalysis = simplified.analysis;
    doc.simplificationText = simplified.simplificationText;
    doc.costEstimate = costEstimate;
    doc.aiProvider = simplified.aiProvider;
    doc.aiModel = simplified.aiModel;
    doc.analysisStatus = 'COMPLETED';
    doc.processingStatus = 'COMPLETED';
    await doc.save();

    sendSuccess(res, 200, 'Medical report reanalyzed.', {
      report: serializeMedicalReport(doc),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id })
      .select('processingStatus ocrStatus analysisStatus errorMessage updatedAt')
      .lean();
    if (!doc) throw new AppError(404, 'Medical report not found.');
    sendSuccess(res, 200, 'Report status retrieved.', doc);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Medical report not found.');
    sendSuccess(res, 200, 'Medical report retrieved.', {
      report: serializeMedicalReport(doc),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/simplification', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Medical report not found.');
    sendSuccess(res, 200, 'Simplification retrieved.', {
      id: doc._id.toString(),
      selectedLanguage: doc.selectedLanguage,
      structuredAnalysis: doc.structuredAnalysis ?? null,
      simplificationText: doc.simplificationText ?? null,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/cost-estimate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Medical report not found.');
    sendSuccess(res, 200, 'Report cost estimate retrieved.', {
      costEstimate: doc.costEstimate ?? null,
    });
  } catch (err) {
    next(err);
  }
});

// Voice script endpoint (uses validated explanation text; never fakes audio file URLs)
router.post('/:id/voice', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Medical report not found.');
    if (!doc.simplificationText) {
      throw new AppError(422, 'Analyze the report first before generating narration.');
    }
    sendSuccess(res, 200, 'Narration script ready for device TTS.', {
      audioFileGenerated: false,
      mode: 'CLIENT_TTS',
      language: doc.selectedLanguage || 'en',
      narrationText: doc.simplificationText,
    });
  } catch (err) {
    next(err);
  }
});

const questionSchema = z.object({
  question: z.string().trim().min(2).max(600),
});

router.post(
  '/:id/questions',
  aiLimiter,
  validate({ body: questionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = assertValidObjectId(req.params.id);
      const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
      if (!doc) throw new AppError(404, 'Medical report not found.');
      if (!doc.extractedText) {
        throw new AppError(422, 'No report text available to answer follow-up questions.');
      }

      const qSafety = evaluateSafety(req.body.question);
      if (qSafety.level === 'EMERGENCY' && qSafety.notice) {
        doc.followUpHistory.push({ question: req.body.question, answer: qSafety.notice, createdAt: new Date() });
        await doc.save();
        sendSuccess(res, 200, 'Emergency notice returned.', {
          answer: qSafety.notice,
          emergency: true,
        });
        return;
      }

      let answer =
        'I cannot verify that from the report alone. Please confirm directly with your treating doctor.';
      if (env.llm.configured && !env.isTest) {
        try {
          const llmRes = await generateLlmResponse(
            [{ role: 'user', content: req.body.question }],
            `Answer strictly from the extracted medical report text below in language "${doc.selectedLanguage || 'en'}".
Do NOT diagnose, prescribe, change dosages, or invent facts. If the report does not contain enough information, state that clearly.

REPORT_TEXT:
${doc.extractedText.slice(0, 10000)}`,
          );
          if (llmRes.content.trim()) answer = llmRes.content.trim();
        } catch {
          // keep safe fallback
        }
      }

      doc.followUpHistory.push({
        question: req.body.question,
        answer,
        createdAt: new Date(),
      });
      await doc.save();

      sendSuccess(res, 200, 'Follow-up answer generated.', {
        answer,
        emergency: false,
      });
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/:id/files', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const doc = await MedicalReportModel.findOne({ _id: id, userId: req.user!.id });
    if (!doc) throw new AppError(404, 'Medical report not found.');
    await deletePrivateFiles(doc.storageKeys || []);
    doc.storageKeys = [];
    doc.files = [];
    await doc.save();
    sendSuccess(res, 200, 'Original report files deleted.');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = assertValidObjectId(req.params.id);
    const deleted = await MedicalReportModel.findOneAndDelete({ _id: id, userId: req.user!.id });
    if (!deleted) throw new AppError(404, 'Medical report not found.');
    await deletePrivateFiles(deleted.storageKeys || []);
    sendSuccess(res, 200, 'Medical report and associated files deleted.');
  } catch (err) {
    next(err);
  }
});

export const medicalReportsRouter = router;
