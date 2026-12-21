import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/environment';
import { authenticate } from '../../middleware/authenticate';
import { aiLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ConversationModel } from '../../models/Conversation.model';
import { MessageModel } from '../../models/Message.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import {
  APPROVED_AI_TOOLS,
  executeApprovedTools,
  type ToolExecutionBundle,
} from './aiTools.service';
import {
  buildEmergencyNotice,
  classifyIntent,
  detectLanguage,
  evaluateSafety,
  sanitizeAiOutput,
} from './safety.service';
import { recommendSpecialties } from './specialty.service';
import {
  buildGroundedSystemContext,
  buildGuidanceBlock,
  extractContextUpdates,
  planApprovedTools,
} from './guidance.service';
import { generateLlmResponse, streamOpenRouterResponse } from './llm.service';
import type {
  AiGuidanceBlock,
  AiIntent,
  AiLanguage,
  AiSourceRef,
  ConversationContextState,
  SafetyMetadata,
  SpecialtySuggestion,
} from '@medonly/shared-types';

const router = Router();
router.use(authenticate);

const chatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(4000),
  city: z.string().trim().max(80).optional(),
  billId: z.string().trim().max(40).optional(),
});

const symptomNavSchema = z.object({
  symptoms: z.array(z.string().trim().min(1).max(120)).min(1).max(15),
  duration: z.string().max(120).optional(),
  severity: z.string().max(60).optional(),
});

function emptyToolBundle(): ToolExecutionBundle {
  return {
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
}

function buildEmergencyResponse(language: AiLanguage, triggeredRules: string[]) {
  const notice = buildEmergencyNotice(language);
  const safetyMetadata: SafetyMetadata = {
    level: 'EMERGENCY',
    triggeredRules,
    notice,
  };
  const guidance: AiGuidanceBlock = {
    summary: 'Immediate emergency medical care is recommended.',
    options: [
      {
        title: 'Emergency Services (India: 112 / 108)',
        description: 'Call immediately or visit the nearest hospital emergency department.',
      },
    ],
    considerations: [
      'MedOnly AI cannot reliably assess emergencies through chat.',
      'No emergency service has been contacted on your behalf.',
    ],
    nextSteps: [
      'Call 112 or 108 immediately if experiencing serious warning signs.',
      'Have someone stay with you until professional help arrives.',
    ],
  };
  const suggestedSpecialties: SpecialtySuggestion[] = [
    {
      specialty: 'Emergency Medicine',
      reason: 'Immediate emergency medical evaluation is recommended.',
      urgencyHint: 'EMERGENCY',
    },
  ];
  return {
    content: notice,
    answer: notice,
    intent: 'EMERGENCY' as AiIntent,
    language,
    emergency: true,
    safetyMetadata,
    guidance,
    suggestedSpecialties,
    followUpQuestions: [] as string[],
    sources: [] as AiSourceRef[],
    limitations: ['Emergency response bypassed LLM to avoid delay.'],
    model: null as string | null,
    usage: {} as Record<string, unknown>,
  };
}

async function resolveConversation(
  userId: string,
  body: { message: string; conversationId?: string; city?: string; billId?: string },
) {
  let conversation = body.conversationId
    ? await ConversationModel.findOne({ _id: body.conversationId, userId })
    : null;

  if (body.conversationId && !conversation) {
    throw new AppError(404, 'Conversation not found.');
  }

  if (!conversation) {
    const initialCtx: ConversationContextState = {};
    if (body.city) initialCtx.city = body.city;
    if (body.billId) initialCtx.activeBillId = body.billId;
    conversation = await ConversationModel.create({
      userId,
      title: body.message.slice(0, 60),
      contextState: initialCtx,
      lastMessageAt: new Date(),
    });
  }

  const historyDocs = await MessageModel.find({ conversationId: conversation._id })
    .sort({ createdAt: -1 })
    .limit(12)
    .lean();

  const history = historyDocs
    .reverse()
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  const mergedContext: ConversationContextState = {
    ...(conversation.contextState || {}),
    ...(body.city ? { city: body.city } : {}),
    ...(body.billId ? { activeBillId: body.billId } : {}),
  };

  return { conversation, history, mergedContext };
}

router.get('/status', (_req: Request, res: Response) => {
  const cfg = env.llm;
  sendSuccess(res, 200, 'AI assistant status retrieved.', {
    serviceReachable: true, // Merged directly inside apps/api
    llmConfigured: cfg.configured,
    provider: cfg.provider,
    model: cfg.configured ? cfg.model : null,
    fallbackModel: cfg.fallbackModel || null,
    streamingSupported: cfg.streamingSupported,
    toolsEnabled: [...APPROVED_AI_TOOLS],
  });
});

router.post(
  '/chat',
  aiLimiter,
  validate({ body: chatSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const body = req.body as {
        message: string;
        conversationId?: string;
        city?: string;
        billId?: string;
      };

      const { conversation, history, mergedContext } = await resolveConversation(userId, body);
      const safety = evaluateSafety(body.message);
      const language = detectLanguage(body.message);
      const intent = classifyIntent(body.message, safety);
      const { suggestions: suggestedSpecialties, followUpQuestions } = recommendSpecialties(
        body.message,
        safety.level,
      );
      const updatedContext = extractContextUpdates(
        body.message,
        mergedContext,
        intent,
        language,
        suggestedSpecialties,
      );

      let toolBundle = emptyToolBundle();
      let finalPayload: ReturnType<typeof buildEmergencyResponse>;

      if (safety.level === 'EMERGENCY') {
        finalPayload = buildEmergencyResponse(language, safety.triggeredRules);
      } else {
        const plannedTools = planApprovedTools(body.message, intent, updatedContext);
        if (plannedTools.length > 0) {
          toolBundle = await executeApprovedTools(userId, plannedTools, updatedContext.city);
        }

        const extraSystemContext = buildGroundedSystemContext({
          safety,
          intent,
          language,
          context: updatedContext,
          matches: suggestedSpecialties,
          toolBundle,
        });

        const llmRes = await generateLlmResponse(
          [...history, { role: 'user', content: body.message }],
          extraSystemContext,
        );

        const { content: cleanedContent, notes: auditNotes } = sanitizeAiOutput(
          llmRes.content,
          safety.level,
        );
        const limitations = Array.from(new Set([...toolBundle.limitations, ...auditNotes]));
        const guidance = buildGuidanceBlock({
          intent,
          language,
          matches: suggestedSpecialties,
          toolBundle,
          limitations,
        });

        finalPayload = {
          content: cleanedContent,
          answer: cleanedContent,
          intent,
          language,
          emergency: false,
          safetyMetadata: {
            level: safety.level,
            triggeredRules: safety.triggeredRules,
            notice: safety.notice,
          },
          guidance,
          suggestedSpecialties,
          followUpQuestions,
          sources: toolBundle.sources,
          limitations,
          model: llmRes.model,
          usage: llmRes.usage,
        };
      }

      await MessageModel.create({
        conversationId: conversation._id,
        role: 'user',
        content: body.message,
        safetyMetadata: { level: 'NORMAL', triggeredRules: [], notice: null },
      });

      const assistantMsg = await MessageModel.create({
        conversationId: conversation._id,
        role: 'assistant',
        content: finalPayload.content,
        intent: finalPayload.intent,
        language: finalPayload.language,
        emergency: finalPayload.emergency,
        safetyMetadata: finalPayload.safetyMetadata,
        guidance: finalPayload.guidance,
        suggestedSpecialties: finalPayload.suggestedSpecialties,
        followUpQuestions: finalPayload.followUpQuestions,
        hospitalResults: toolBundle.hospitalResults,
        costResults: toolBundle.costResults,
        doctorResults: toolBundle.doctorResults,
        medicineResults: toolBundle.medicineResults,
        sources: finalPayload.sources,
        limitations: finalPayload.limitations,
        llmModel: finalPayload.model,
        usage: finalPayload.usage,
      });

      conversation.contextState = updatedContext;
      conversation.lastMessageAt = new Date();
      await conversation.save();

      sendSuccess(res, 200, 'Response generated successfully.', {
        conversationId: conversation._id.toString(),
        messageId: assistantMsg._id.toString(),
        content: finalPayload.content,
        answer: finalPayload.answer,
        intent: finalPayload.intent,
        language: finalPayload.language,
        emergency: finalPayload.emergency,
        safetyMetadata: finalPayload.safetyMetadata,
        guidance: finalPayload.guidance,
        suggestedSpecialties: finalPayload.suggestedSpecialties,
        followUpQuestions: finalPayload.followUpQuestions,
        hospitalResults: toolBundle.hospitalResults,
        costResults: toolBundle.costResults,
        doctorResults: toolBundle.doctorResults,
        medicineResults: toolBundle.medicineResults,
        sources: finalPayload.sources,
        limitations: finalPayload.limitations,
        contextState: conversation.contextState,
        model: finalPayload.model,
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/chat/stream',
  aiLimiter,
  validate({ body: chatSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    try {
      const userId = req.user!.id;
      const body = req.body as {
        message: string;
        conversationId?: string;
        city?: string;
        billId?: string;
      };

      const { conversation, history, mergedContext } = await resolveConversation(userId, body);
      const safety = evaluateSafety(body.message);
      const language = detectLanguage(body.message);
      const intent = classifyIntent(body.message, safety);
      const { suggestions: suggestedSpecialties, followUpQuestions } = recommendSpecialties(
        body.message,
        safety.level,
      );
      const updatedContext = extractContextUpdates(
        body.message,
        mergedContext,
        intent,
        language,
        suggestedSpecialties,
      );

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const writeEvent = (event: string, data: unknown) => {
        if (!res.writableEnded) {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        }
      };

      // Deterministic emergency fast-path streams immediately without calling OpenRouter
      if (safety.level === 'EMERGENCY') {
        const em = buildEmergencyResponse(language, safety.triggeredRules);
        await MessageModel.create({
          conversationId: conversation._id,
          role: 'user',
          content: body.message,
          safetyMetadata: { level: 'NORMAL', triggeredRules: [], notice: null },
        });
        const assistantMsg = await MessageModel.create({
          conversationId: conversation._id,
          role: 'assistant',
          content: em.content,
          intent: em.intent,
          language: em.language,
          emergency: true,
          safetyMetadata: em.safetyMetadata,
          guidance: em.guidance,
          suggestedSpecialties: em.suggestedSpecialties,
          followUpQuestions: [],
          sources: [],
          limitations: em.limitations,
          llmModel: null,
        });
        conversation.contextState = updatedContext;
        conversation.lastMessageAt = new Date();
        await conversation.save();

        writeEvent('meta', {
          conversationId: conversation._id.toString(),
          intent: em.intent,
          language: em.language,
          emergency: true,
          safetyMetadata: em.safetyMetadata,
          suggestedSpecialties: em.suggestedSpecialties,
        });
        writeEvent('token', { delta: em.content });
        writeEvent('done', {
          ...em,
          conversationId: conversation._id.toString(),
          messageId: assistantMsg._id.toString(),
          hospitalResults: [],
          costResults: [],
          doctorResults: [],
          medicineResults: [],
          contextState: updatedContext,
        });
        res.end();
        return;
      }

      const plannedTools = planApprovedTools(body.message, intent, updatedContext);
      const toolBundle =
        plannedTools.length > 0
          ? await executeApprovedTools(userId, plannedTools, updatedContext.city)
          : emptyToolBundle();

      writeEvent('meta', {
        conversationId: conversation._id.toString(),
        intent,
        language,
        emergency: false,
        safetyMetadata: {
          level: safety.level,
          triggeredRules: safety.triggeredRules,
          notice: safety.notice,
        },
        suggestedSpecialties,
      });

      writeEvent('tools', {
        conversationId: conversation._id.toString(),
        hospitalResults: toolBundle.hospitalResults,
        costResults: toolBundle.costResults,
        doctorResults: toolBundle.doctorResults,
        medicineResults: toolBundle.medicineResults,
        sources: toolBundle.sources,
        limitations: toolBundle.limitations,
        executedTools: toolBundle.executedTools,
      });

      const extraSystemContext = buildGroundedSystemContext({
        safety,
        intent,
        language,
        context: updatedContext,
        matches: suggestedSpecialties,
        toolBundle,
      });

      let fullText = '';
      let reportedModel: string | null = null;
      let usage: Record<string, unknown> = {};

      for await (const evt of streamOpenRouterResponse(
        [...history, { role: 'user', content: body.message }],
        extraSystemContext,
        abortController.signal,
      )) {
        if (evt.type === 'token') {
          fullText += evt.delta;
          writeEvent('token', { delta: evt.delta });
        } else if (evt.type === 'error') {
          writeEvent('error', { status: evt.status, message: evt.message });
          res.end();
          return;
        } else if (evt.type === 'done') {
          reportedModel = evt.model;
          usage = evt.usage;
        }
      }

      if (fullText.trim()) {
        const { content: cleanedContent, notes: auditNotes } = sanitizeAiOutput(
          fullText,
          safety.level,
        );
        const limitations = Array.from(new Set([...toolBundle.limitations, ...auditNotes]));
        const guidance = buildGuidanceBlock({
          intent,
          language,
          matches: suggestedSpecialties,
          toolBundle,
          limitations,
        });

        await MessageModel.create({
          conversationId: conversation._id,
          role: 'user',
          content: body.message,
          safetyMetadata: { level: 'NORMAL', triggeredRules: [], notice: null },
        });
        const assistantMsg = await MessageModel.create({
          conversationId: conversation._id,
          role: 'assistant',
          content: cleanedContent,
          intent,
          language,
          emergency: false,
          safetyMetadata: {
            level: safety.level,
            triggeredRules: safety.triggeredRules,
            notice: safety.notice,
          },
          guidance,
          suggestedSpecialties,
          followUpQuestions,
          hospitalResults: toolBundle.hospitalResults,
          costResults: toolBundle.costResults,
          doctorResults: toolBundle.doctorResults,
          medicineResults: toolBundle.medicineResults,
          sources: toolBundle.sources,
          limitations,
          llmModel: reportedModel,
          usage,
        });

        conversation.contextState = updatedContext;
        conversation.lastMessageAt = new Date();
        await conversation.save();

        writeEvent('done', {
          conversationId: conversation._id.toString(),
          messageId: assistantMsg._id.toString(),
          content: cleanedContent,
          answer: cleanedContent,
          intent,
          language,
          emergency: false,
          safetyMetadata: {
            level: safety.level,
            triggeredRules: safety.triggeredRules,
            notice: safety.notice,
          },
          guidance,
          suggestedSpecialties,
          followUpQuestions,
          hospitalResults: toolBundle.hospitalResults,
          costResults: toolBundle.costResults,
          doctorResults: toolBundle.doctorResults,
          medicineResults: toolBundle.medicineResults,
          sources: toolBundle.sources,
          limitations,
          contextState: updatedContext,
          model: reportedModel,
          usage,
        });
      }

      if (!res.writableEnded) res.end();
    } catch (err) {
      if (res.headersSent) {
        const message = err instanceof AppError ? err.message : 'Streaming failed.';
        res.write(`event: error\ndata: ${JSON.stringify({ message })}\n\n`);
        res.end();
        return;
      }
      next(err);
    }
  },
);

router.post(
  '/symptom-navigation',
  aiLimiter,
  validate({ body: symptomNavSchema }),
  (req: Request, res: Response) => {
    const { symptoms, duration, severity } = req.body as {
      symptoms: string[];
      duration?: string;
      severity?: string;
    };
    const combined = [...symptoms, duration || '', severity || ''].join(' ');
    const safety = evaluateSafety(combined);
    const { suggestions, followUpQuestions } = recommendSpecialties(combined, safety.level);

    sendSuccess(res, 200, 'Symptom navigation suggestions generated.', {
      symptoms,
      safetyLevel: safety.level,
      safetyNotice: safety.notice,
      suggestedSpecialties: suggestions,
      followUpQuestions,
      disclaimer:
        'These suggestions are for healthcare navigation only and are not a medical diagnosis. Always consult a qualified healthcare professional.',
    });
  },
);

router.get('/conversations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const docs = await ConversationModel.find({ userId: req.user!.id })
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(res, 200, 'Conversations retrieved.', {
      items: docs.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        status: c.status,
        contextState: c.contextState ?? {},
        lastMessageAt: c.lastMessageAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/conversations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conversation = await ConversationModel.findOne({
      _id: req.params.id,
      userId: req.user!.id,
    }).lean();
    if (!conversation) throw new AppError(404, 'Conversation not found.');

    const messages = await MessageModel.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    sendSuccess(res, 200, 'Conversation retrieved.', {
      conversation: {
        id: conversation._id.toString(),
        title: conversation.title,
        status: conversation.status,
        contextState: conversation.contextState ?? {},
        lastMessageAt: conversation.lastMessageAt.toISOString(),
        createdAt: conversation.createdAt.toISOString(),
      },
      messages: messages.map((m) => ({
        id: m._id.toString(),
        conversationId: m.conversationId.toString(),
        role: m.role,
        content: m.content,
        intent: m.intent,
        language: m.language,
        emergency: m.emergency,
        safetyMetadata: m.safetyMetadata,
        guidance: m.guidance ?? null,
        suggestedSpecialties: m.suggestedSpecialties ?? [],
        followUpQuestions: m.followUpQuestions ?? [],
        hospitalResults: m.hospitalResults ?? [],
        costResults: m.costResults ?? [],
        doctorResults: m.doctorResults ?? [],
        medicineResults: m.medicineResults ?? [],
        sources: m.sources ?? [],
        limitations: m.limitations ?? [],
        model: m.llmModel ?? null,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/conversations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conversation = await ConversationModel.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!conversation) throw new AppError(404, 'Conversation not found.');
    await MessageModel.deleteMany({ conversationId: conversation._id });
    sendSuccess(res, 200, 'Conversation deleted.');
  } catch (err) {
    next(err);
  }
});

export const aiRouter = router;
