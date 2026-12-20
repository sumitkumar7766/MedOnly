import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { aiLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ConversationModel } from '../../models/Conversation.model';
import { MessageModel } from '../../models/Message.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { callAiService, fetchAiServiceStream, getAiServiceHealth } from '../../utils/aiClient';
import {
  APPROVED_AI_TOOLS,
  executeApprovedTools,
  type PlannedToolCall,
  type ToolExecutionBundle,
} from './aiTools.service';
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

// Deterministic emergency safeguard mirrored at API gateway level (English + Hindi + Hinglish)
const EMERGENCY_REGEX =
  /(severe chest pain|chest pain|chest tightness|can't breathe|cannot breathe|difficulty breathing|stroke|face drooping|slurred speech|unconscious|behosh|uncontrolled bleeding|heavy bleeding|seene mein dard|chhati mein dard|saans nahi aa|saans lene mein takleef|suicidal|want to die|kill myself|सीने में दर्द|छाती में दर्द|सांस नहीं आ|बेहोश|लगातार खून|लकवा)/i;

function buildGatewayEmergencyPayload(message: string) {
  const isHindi = /[\u0900-\u097F]/.test(message);
  const isHinglish = /\b(mujhe|mera|seene|chhati|saans|dard|behosh|khoon|nahi|hai)\b/i.test(message);
  const language: AiLanguage = isHindi ? 'hindi' : isHinglish ? 'hinglish' : 'english';

  const notice = isHindi
    ? 'ये लक्षण किसी गंभीर मेडिकल इमरजेंसी का संकेत हो सकते हैं। कृपया तुरंत इमरजेंसी सहायता लें और भारत में **112** या एम्बुलेंस **108** पर कॉल करें। यह चैट असिस्टेंट इमरजेंसी का आकलन नहीं कर सकता।'
    : isHinglish
      ? 'Yeh symptoms kisi serious medical emergency ka sanket ho sakte hain. Kripya turant emergency medical care lein aur India mein **112** ya ambulance **108** par call karein. Yeh chat assistant emergency ko reliably assess nahi kar sakta.'
      : 'These symptoms may indicate a serious medical emergency. Please seek immediate emergency medical care or call local emergency services (in India: **112** or **108**) rather than relying on this chat assistant. This assistant cannot assess emergencies through chat and has not contacted emergency services on your behalf.';

  return {
    content: notice,
    answer: notice,
    intent: 'EMERGENCY' as AiIntent,
    language,
    emergency: true,
    safetyMetadata: {
      level: 'EMERGENCY' as const,
      triggeredRules: ['GATEWAY_EMERGENCY_KEYWORD'],
      notice,
    },
    guidance: {
      summary: 'Immediate emergency medical care is recommended.',
      options: [
        {
          title: 'Emergency Services (India: 112 / 108)',
          description: 'Call immediately or visit the nearest hospital emergency department.',
        },
      ],
      considerations: [
        'This chat assistant cannot reliably assess emergencies.',
        'MedOnly has not contacted emergency services on your behalf.',
      ],
      nextSteps: ['Call 112 or 108 immediately if experiencing serious warning signs.'],
    },
    suggestedSpecialties: [
      {
        specialty: 'Emergency Medicine',
        reason: 'Immediate emergency medical evaluation is recommended.',
        urgencyHint: 'EMERGENCY' as const,
      },
    ],
    followUpQuestions: [] as string[],
    sources: [] as AiSourceRef[],
    limitations: ['Emergency response bypassed LLM to avoid delay.'],
    model: null as string | null,
  };
}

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

async function resolveConversationAndPlan(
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

async function planAndRunTools(
  userId: string,
  message: string,
  context: ConversationContextState,
): Promise<{ updatedContext: ConversationContextState; toolBundle: ToolExecutionBundle }> {
  let plannedTools: PlannedToolCall[] = [];
  let updatedContext: ConversationContextState = { ...context };

  try {
    const plan = await callAiService<{
      updatedContext?: ConversationContextState;
      plannedTools?: PlannedToolCall[];
    }>({
      path: '/internal/v1/plan-tools',
      timeoutMs: 6000,
      body: { message, conversationContext: context },
    });
    if (plan?.updatedContext) {
      updatedContext = { ...updatedContext, ...plan.updatedContext };
    }
    if (Array.isArray(plan?.plannedTools)) {
      plannedTools = plan.plannedTools;
    }
  } catch {
    // Let main chat request handle AI service connectivity error clearly
    return { updatedContext, toolBundle: emptyToolBundle() };
  }

  if (plannedTools.length === 0) {
    return { updatedContext, toolBundle: emptyToolBundle() };
  }

  const toolBundle = await executeApprovedTools(userId, plannedTools, updatedContext.city);
  return { updatedContext, toolBundle };
}

router.get('/status', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const health = await getAiServiceHealth();
    sendSuccess(res, 200, 'AI assistant status retrieved.', {
      serviceReachable: health.reachable,
      llmConfigured: health.llmConfigured,
      provider: health.provider,
      model: health.model,
      fallbackModel: health.fallbackModel,
      streamingSupported: health.streamingSupported,
      toolsEnabled: [...APPROVED_AI_TOOLS],
    });
  } catch (err) {
    next(err);
  }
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

      const { conversation, history, mergedContext } = await resolveConversationAndPlan(userId, body);

      let finalPayload: {
        content: string;
        answer: string;
        intent: AiIntent;
        language: AiLanguage;
        emergency: boolean;
        safetyMetadata: SafetyMetadata;
        guidance?: AiGuidanceBlock | null;
        suggestedSpecialties: SpecialtySuggestion[];
        followUpQuestions: string[];
        sources: AiSourceRef[];
        limitations: string[];
        contextState?: ConversationContextState;
        model?: string | null;
        usage?: Record<string, unknown>;
      };
      let toolBundle = emptyToolBundle();

      if (EMERGENCY_REGEX.test(body.message)) {
        finalPayload = {
          ...buildGatewayEmergencyPayload(body.message),
          contextState: mergedContext,
        };
      } else {
        const planned = await planAndRunTools(userId, body.message, mergedContext);
        toolBundle = planned.toolBundle;

        const aiData = await callAiService<typeof finalPayload>({
          path: '/internal/v1/chat',
          body: {
            message: body.message,
            history,
            conversationContext: planned.updatedContext,
            toolResults: toolBundle,
          },
        });

        finalPayload = {
          ...aiData,
          content: aiData.content || aiData.answer,
          answer: aiData.answer || aiData.content,
          emergency: Boolean(aiData.emergency || aiData.safetyMetadata?.level === 'EMERGENCY'),
          sources: [...toolBundle.sources, ...(aiData.sources ?? []).filter((s) => !toolBundle.sources.some((t) => t.name === s.name))],
          limitations: Array.from(new Set([...toolBundle.limitations, ...(aiData.limitations ?? [])])),
          contextState: aiData.contextState || planned.updatedContext,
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
        guidance: finalPayload.guidance ?? null,
        suggestedSpecialties: finalPayload.suggestedSpecialties ?? [],
        followUpQuestions: finalPayload.followUpQuestions ?? [],
        hospitalResults: toolBundle.hospitalResults,
        costResults: toolBundle.costResults,
        doctorResults: toolBundle.doctorResults,
        medicineResults: toolBundle.medicineResults,
        sources: finalPayload.sources,
        limitations: finalPayload.limitations,
        llmModel: finalPayload.model ?? null,
        usage: finalPayload.usage ?? {},
      });

      conversation.contextState = finalPayload.contextState || mergedContext;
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
        guidance: finalPayload.guidance ?? null,
        suggestedSpecialties: finalPayload.suggestedSpecialties ?? [],
        followUpQuestions: finalPayload.followUpQuestions ?? [],
        hospitalResults: toolBundle.hospitalResults,
        costResults: toolBundle.costResults,
        doctorResults: toolBundle.doctorResults,
        medicineResults: toolBundle.medicineResults,
        sources: finalPayload.sources,
        limitations: finalPayload.limitations,
        contextState: conversation.contextState,
        model: finalPayload.model ?? null,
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

      const { conversation, history, mergedContext } = await resolveConversationAndPlan(userId, body);

      // Gateway emergency fast-path streams immediately without calling OpenRouter
      if (EMERGENCY_REGEX.test(body.message)) {
        const em = buildGatewayEmergencyPayload(body.message);
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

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
        conversation.lastMessageAt = new Date();
        await conversation.save();

        const sendEvt = (event: string, data: unknown) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };
        sendEvt('meta', {
          conversationId: conversation._id.toString(),
          intent: 'EMERGENCY',
          language: em.language,
          emergency: true,
          safetyMetadata: em.safetyMetadata,
          suggestedSpecialties: em.suggestedSpecialties,
        });
        sendEvt('token', { delta: em.content });
        sendEvt('done', {
          ...em,
          conversationId: conversation._id.toString(),
          messageId: assistantMsg._id.toString(),
          hospitalResults: [],
          costResults: [],
          doctorResults: [],
          medicineResults: [],
          contextState: mergedContext,
        });
        res.end();
        return;
      }

      const planned = await planAndRunTools(userId, body.message, mergedContext);
      const toolBundle = planned.toolBundle;

      const upstream = await fetchAiServiceStream(
        '/internal/v1/chat/stream',
        {
          message: body.message,
          history,
          conversationContext: planned.updatedContext,
          toolResults: toolBundle,
        },
        abortController.signal,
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

      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';
      let finalDoneData: Record<string, unknown> | null = null;
      let streamedText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) {
            currentEvent = 'message';
            continue;
          }
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (!line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          let parsed: Record<string, unknown>;
          try {
            parsed = JSON.parse(dataStr) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (currentEvent === 'token') {
            streamedText += String(parsed.delta ?? '');
            writeEvent('token', parsed);
          } else if (currentEvent === 'meta') {
            writeEvent('meta', { ...parsed, conversationId: conversation._id.toString() });
          } else if (currentEvent === 'error') {
            writeEvent('error', parsed);
            res.end();
            return;
          } else if (currentEvent === 'done') {
            finalDoneData = parsed;
          }
        }
      }

      if (finalDoneData || streamedText.trim()) {
        const content = String(finalDoneData?.content || streamedText);
        const safetyMetadata = (finalDoneData?.safetyMetadata as SafetyMetadata) || {
          level: 'NORMAL',
          triggeredRules: [],
          notice: null,
        };
        const sources = Array.from(
          new Map(
            [...toolBundle.sources, ...((finalDoneData?.sources as AiSourceRef[]) ?? [])].map((s) => [
              `${s.name}|${s.verificationStatus}`,
              s,
            ]),
          ).values(),
        );
        const limitations = Array.from(
          new Set([...toolBundle.limitations, ...((finalDoneData?.limitations as string[]) ?? [])]),
        );

        await MessageModel.create({
          conversationId: conversation._id,
          role: 'user',
          content: body.message,
          safetyMetadata: { level: 'NORMAL', triggeredRules: [], notice: null },
        });
        const assistantMsg = await MessageModel.create({
          conversationId: conversation._id,
          role: 'assistant',
          content,
          intent: (finalDoneData?.intent as AiIntent) || 'GENERAL_GUIDANCE',
          language: (finalDoneData?.language as AiLanguage) || 'english',
          emergency: Boolean(finalDoneData?.emergency),
          safetyMetadata,
          guidance: (finalDoneData?.guidance as AiGuidanceBlock) ?? null,
          suggestedSpecialties: (finalDoneData?.suggestedSpecialties as SpecialtySuggestion[]) ?? [],
          followUpQuestions: (finalDoneData?.followUpQuestions as string[]) ?? [],
          hospitalResults: toolBundle.hospitalResults,
          costResults: toolBundle.costResults,
          doctorResults: toolBundle.doctorResults,
          medicineResults: toolBundle.medicineResults,
          sources,
          limitations,
          llmModel: (finalDoneData?.model as string) ?? null,
          usage: (finalDoneData?.usage as Record<string, unknown>) ?? {},
        });

        conversation.contextState =
          (finalDoneData?.contextState as ConversationContextState) || planned.updatedContext;
        conversation.lastMessageAt = new Date();
        await conversation.save();

        writeEvent('done', {
          ...finalDoneData,
          conversationId: conversation._id.toString(),
          messageId: assistantMsg._id.toString(),
          content,
          answer: content,
          hospitalResults: toolBundle.hospitalResults,
          costResults: toolBundle.costResults,
          doctorResults: toolBundle.doctorResults,
          medicineResults: toolBundle.medicineResults,
          sources,
          limitations,
          contextState: conversation.contextState,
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
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await callAiService({
        path: '/internal/v1/symptom-navigation',
        body: req.body,
      });
      sendSuccess(res, 200, 'Symptom navigation suggestions generated.', data);
    } catch (err) {
      next(err);
    }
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
