import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { aiLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ConversationModel } from '../../models/Conversation.model';
import { MessageModel } from '../../models/Message.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { callAiService } from '../../utils/aiClient';
import type { SafetyMetadata, SpecialtySuggestion } from '@medonly/shared-types';

const router = Router();
router.use(authenticate);

const chatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(4000),
});

const symptomNavSchema = z.object({
  symptoms: z.array(z.string().trim().min(1).max(120)).min(1).max(15),
  duration: z.string().max(120).optional(),
  severity: z.string().max(60).optional(),
});

// Deterministic emergency safeguard mirrored at API gateway level
const EMERGENCY_REGEX =
  /\b(severe chest pain|chest pain|can't breathe|cannot breathe|difficulty breathing|stroke|face drooping|slurred speech|unconscious|behosh|uncontrolled bleeding|heavy bleeding|seene mein dard|saans nahi aa|suicidal|want to die)\b/i;

router.post(
  '/chat',
  aiLimiter,
  validate({ body: chatSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const { message, conversationId } = req.body as {
        message: string;
        conversationId?: string;
      };

      let conversation = conversationId
        ? await ConversationModel.findOne({ _id: conversationId, userId })
        : null;

      if (conversationId && !conversation) {
        throw new AppError(404, 'Conversation not found.');
      }

      if (!conversation) {
        conversation = await ConversationModel.create({
          userId,
          title: message.slice(0, 60),
          lastMessageAt: new Date(),
        });
      }

      const historyDocs = await MessageModel.find({ conversationId: conversation._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();
      const history = historyDocs
        .reverse()
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

      let aiData: {
        answer: string;
        safetyMetadata: SafetyMetadata;
        suggestedSpecialties: SpecialtySuggestion[];
        followUpQuestions: string[];
      };

      if (EMERGENCY_REGEX.test(message)) {
        const notice =
          'These symptoms may indicate a medical emergency. Please seek immediate emergency medical care or call local emergency services (in India: 108 or 112) rather than relying on this chat assistant.';
        aiData = {
          answer: notice,
          safetyMetadata: {
            level: 'EMERGENCY',
            triggeredRules: ['GATEWAY_EMERGENCY_KEYWORD'],
            notice,
          },
          suggestedSpecialties: [
            {
              specialty: 'Emergency Medicine',
              reason: 'Immediate emergency medical evaluation is recommended.',
              urgencyHint: 'EMERGENCY',
            },
          ],
          followUpQuestions: [],
        };
      } else {
        aiData = await callAiService({
          path: '/internal/v1/chat',
          body: { message, history },
        });
      }

      await MessageModel.create({
        conversationId: conversation._id,
        role: 'user',
        content: message,
        safetyMetadata: { level: 'NORMAL', triggeredRules: [], notice: null },
      });

      const assistantMsg = await MessageModel.create({
        conversationId: conversation._id,
        role: 'assistant',
        content: aiData.answer,
        safetyMetadata: aiData.safetyMetadata,
        suggestedSpecialties: aiData.suggestedSpecialties ?? [],
        followUpQuestions: aiData.followUpQuestions ?? [],
      });

      conversation.lastMessageAt = new Date();
      await conversation.save();

      sendSuccess(res, 200, 'Response generated successfully.', {
        conversationId: conversation._id.toString(),
        messageId: assistantMsg._id.toString(),
        answer: aiData.answer,
        suggestedSpecialties: aiData.suggestedSpecialties ?? [],
        followUpQuestions: aiData.followUpQuestions ?? [],
        safetyMetadata: aiData.safetyMetadata,
      });
    } catch (err) {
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
        lastMessageAt: conversation.lastMessageAt.toISOString(),
        createdAt: conversation.createdAt.toISOString(),
      },
      messages: messages.map((m) => ({
        id: m._id.toString(),
        conversationId: m.conversationId.toString(),
        role: m.role,
        content: m.content,
        safetyMetadata: m.safetyMetadata,
        suggestedSpecialties: m.suggestedSpecialties ?? [],
        followUpQuestions: m.followUpQuestions ?? [],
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
