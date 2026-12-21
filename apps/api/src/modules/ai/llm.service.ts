import { env } from '../../config/environment';
import { AppError } from '../../utils/apiResponse';
import { MEDONLY_SYSTEM_PROMPT } from './systemPrompt';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmResult {
  content: string;
  model: string;
  usage: Record<string, unknown>;
}

export type LlmStreamEvent =
  | { type: 'token'; delta: string }
  | { type: 'done'; model: string; usage: Record<string, unknown> }
  | { type: 'error'; status: number; message: string };

function openRouterHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': env.OPENROUTER_SITE_URL,
    'X-Title': env.OPENROUTER_APP_NAME,
  };
}

function mapUpstreamError(status: number, provider: string): AppError {
  if (status === 401 || status === 403) {
    return new AppError(
      401,
      `${provider} rejected the configured API key. Verify OPENROUTER_API_KEY in apps/api/.env.`,
    );
  }
  if (status === 429) {
    return new AppError(429, `${provider} rate limit reached. Please wait a moment and try again.`);
  }
  if (status === 404 || status === 400) {
    return new AppError(
      502,
      `${provider} model request failed (HTTP ${status}). Check OPENROUTER_MODEL configuration.`,
    );
  }
  return new AppError(502, `Failed to obtain a valid response from ${provider} (HTTP ${status}).`);
}

function buildCandidateModels(): string[] {
  const cfg = env.llm;
  const models = [cfg.model || 'google/gemini-2.0-flash-001'];
  if (cfg.provider === 'openrouter' && cfg.fallbackModel && cfg.fallbackModel !== cfg.model) {
    models.push(cfg.fallbackModel);
  }
  return models;
}

export async function generateLlmResponse(
  messages: LlmMessage[],
  extraSystemContext = '',
): Promise<LlmResult> {
  const cfg = env.llm;
  if (!cfg.configured) {
    throw new AppError(
      503,
      'AI LLM provider is not configured on this server. Set OPENROUTER_API_KEY in apps/api/.env.',
    );
  }

  const systemPrompt = extraSystemContext
    ? `${MEDONLY_SYSTEM_PROMPT}\n\n${extraSystemContext}`
    : MEDONLY_SYSTEM_PROMPT;

  if (cfg.provider === 'openrouter' || cfg.provider === 'openai' || cfg.provider === 'openai_compatible') {
    const headers =
      cfg.provider === 'openrouter'
        ? openRouterHeaders(cfg.apiKey)
        : { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' };
    const candidateModels = buildCandidateModels();
    let lastError: AppError | null = null;

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), cfg.timeoutMs);
      let resp: Response;
      try {
        resp = await fetch(`${cfg.baseUrl}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            messages: [{ role: 'system', content: systemPrompt }, ...messages],
            temperature: 0.3,
            max_tokens: 1200,
          }),
          signal: controller.signal,
        });
      } catch (err) {
        clearTimeout(timeout);
        lastError =
          err instanceof Error && err.name === 'AbortError'
            ? new AppError(504, 'Configured AI provider timed out. Please try again.')
            : new AppError(502, 'Network error while reaching the configured AI provider.');
        continue;
      } finally {
        clearTimeout(timeout);
      }

      if (resp.status === 401 || resp.status === 403) {
        // Never retry invalid credentials against fallback models
        throw mapUpstreamError(resp.status, cfg.provider.toUpperCase());
      }
      if (!resp.ok) {
        lastError = mapUpstreamError(resp.status, cfg.provider.toUpperCase());
        if ([402, 404, 429, 500, 502, 503, 504].includes(resp.status)) {
          continue;
        }
        throw lastError;
      }

      try {
        const data = (await resp.json()) as {
          model?: string;
          usage?: Record<string, unknown>;
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim() || '';
        if (!content) throw new Error('Empty completion');
        return {
          content,
          model: data.model || model,
          usage: data.usage || {},
        };
      } catch {
        lastError = new AppError(502, 'Received an invalid response format from the AI provider.');
      }
    }

    throw lastError || new AppError(502, 'Failed to obtain a response from the configured AI provider.');
  }

  if (cfg.provider === 'gemini') {
    const model = cfg.model || 'gemini-2.0-flash';
    const baseUrl = (env.LLM_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      const resp = await fetch(`${baseUrl}/models/${model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: messages.map((m) => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.content }],
          })),
          generationConfig: { temperature: 0.3 },
        }),
        signal: controller.signal,
      });
      if (!resp.ok) throw mapUpstreamError(resp.status, 'GEMINI');
      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      if (!text) throw new AppError(502, 'Gemini returned an empty response.');
      return { content: text, model, usage: {} };
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AppError(504, 'Configured AI provider timed out. Please try again.');
      }
      throw new AppError(502, 'Failed to obtain a valid response from Gemini.');
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new AppError(503, `Unsupported LLM provider: ${cfg.provider}`);
}

export async function* streamOpenRouterResponse(
  messages: LlmMessage[],
  extraSystemContext = '',
  externalSignal?: AbortSignal,
): AsyncGenerator<LlmStreamEvent> {
  const cfg = env.llm;
  if (!cfg.configured) {
    yield {
      type: 'error',
      status: 503,
      message: 'AI LLM provider is not configured on this server. Set OPENROUTER_API_KEY in apps/api/.env.',
    };
    return;
  }

  if (!cfg.streamingSupported) {
    try {
      const result = await generateLlmResponse(messages, extraSystemContext);
      yield { type: 'token', delta: result.content };
      yield { type: 'done', model: result.model, usage: result.usage };
    } catch (err) {
      const status = err instanceof AppError ? err.statusCode : 502;
      const message = err instanceof Error ? err.message : 'AI provider failed.';
      yield { type: 'error', status, message };
    }
    return;
  }

  const systemPrompt = extraSystemContext
    ? `${MEDONLY_SYSTEM_PROMPT}\n\n${extraSystemContext}`
    : MEDONLY_SYSTEM_PROMPT;
  const headers =
    cfg.provider === 'openrouter'
      ? openRouterHeaders(cfg.apiKey)
      : { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' };
  const candidateModels = buildCandidateModels();

  let lastStatus = 502;
  let lastMessage = 'Failed to stream response from AI provider.';

  for (const model of candidateModels) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), cfg.timeoutMs);
    const onAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onAbort, { once: true });

    let emittedAny = false;
    let reportedModel = model;
    let usage: Record<string, unknown> = {};

    try {
      const resp = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: systemPrompt }, ...messages],
          temperature: 0.3,
          max_tokens: 1200,
          stream: true,
        }),
        signal: controller.signal,
      });

      if (resp.status === 401 || resp.status === 403) {
        const mapped = mapUpstreamError(resp.status, cfg.provider.toUpperCase());
        yield { type: 'error', status: mapped.statusCode, message: mapped.message };
        return;
      }

      if (!resp.ok || !resp.body) {
        const mapped = mapUpstreamError(resp.status, cfg.provider.toUpperCase());
        lastStatus = mapped.statusCode;
        lastMessage = mapped.message;
        if ([402, 404, 429, 500, 502, 503, 504].includes(resp.status)) {
          continue;
        }
        yield { type: 'error', status: lastStatus, message: lastMessage };
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          if (dataStr === '[DONE]') break;
          let chunk: {
            model?: string;
            usage?: Record<string, unknown>;
            choices?: Array<{ delta?: { content?: string } }>;
          };
          try {
            chunk = JSON.parse(dataStr) as typeof chunk;
          } catch {
            continue;
          }
          if (chunk.model) reportedModel = chunk.model;
          if (chunk.usage) usage = chunk.usage;
          const delta = chunk.choices?.[0]?.delta?.content;
          if (delta) {
            emittedAny = true;
            yield { type: 'token', delta };
          }
        }
      }

      if (emittedAny) {
        yield { type: 'done', model: reportedModel, usage };
        return;
      }
      lastMessage = 'AI provider returned an empty stream.';
    } catch (err) {
      if (externalSignal?.aborted) {
        return;
      }
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      lastStatus = isTimeout ? 504 : 502;
      lastMessage = isTimeout
        ? 'Configured AI provider timed out. Please try again.'
        : 'Network error while streaming from AI provider.';
      if (emittedAny) {
        yield { type: 'error', status: lastStatus, message: lastMessage };
        return;
      }
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener('abort', onAbort);
    }
  }

  yield { type: 'error', status: lastStatus, message: lastMessage };
}
