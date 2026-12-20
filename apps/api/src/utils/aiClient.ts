import { env } from '../config/environment';
import { AppError } from './apiResponse';

export interface AiServiceRequestOptions {
  method?: 'GET' | 'POST';
  path: string;
  body?: unknown;
  timeoutMs?: number;
}

export async function callAiService<T>(options: AiServiceRequestOptions): Promise<T> {
  const url = `${env.AI_SERVICE_URL.replace(/\/$/, '')}${options.path}`;
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? env.AI_SERVICE_TIMEOUT_MS,
  );

  try {
    const response = await fetch(url, {
      method: options.method ?? 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': env.aiServiceInternalSecret,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const json = (await response.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
      detail?: string;
      data?: T;
    } | null;

    if (!response.ok) {
      throw new AppError(
        response.status >= 400 && response.status < 600 ? response.status : 503,
        json?.message || json?.detail || 'AI service returned an error.',
      );
    }

    if (json && json.data !== undefined) {
      return json.data;
    }
    return json as T;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppError(504, 'AI service request timed out. Please try again.');
    }
    throw new AppError(
      503,
      'AI service is currently unavailable. Please verify it is running and configured.',
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchAiServiceStream(
  path: string,
  body: unknown,
  externalSignal?: AbortSignal,
): Promise<globalThis.Response> {
  const url = `${env.AI_SERVICE_URL.replace(/\/$/, '')}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.AI_SERVICE_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': env.aiServiceInternalSecret,
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      const errJson = (await response.json().catch(() => null)) as {
        detail?: string;
        message?: string;
      } | null;
      throw new AppError(
        response.status >= 400 && response.status < 600 ? response.status : 503,
        errJson?.message || errJson?.detail || 'AI streaming service returned an error.',
      );
    }
    clearTimeout(timeout);
    return response;
  } catch (err) {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    if (err instanceof AppError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppError(504, 'AI streaming request timed out or was cancelled.');
    }
    throw new AppError(
      503,
      'AI service is currently unavailable. Please verify it is running and configured.',
    );
  }
}

export async function getAiServiceHealth(): Promise<{
  reachable: boolean;
  llmConfigured: boolean;
  provider: string;
  model: string | null;
  fallbackModel: string | null;
  streamingSupported: boolean;
}> {
  const url = `${env.AI_SERVICE_URL.replace(/\/$/, '')}/health`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      return {
        reachable: false,
        llmConfigured: false,
        provider: 'openrouter',
        model: null,
        fallbackModel: null,
        streamingSupported: false,
      };
    }
    const data = (await res.json()) as {
      providers?: {
        llm?: {
          provider?: string;
          configured?: boolean;
          model?: string | null;
          fallbackModel?: string | null;
          streamingSupported?: boolean;
        };
      };
    };
    const llm = data.providers?.llm;
    return {
      reachable: true,
      llmConfigured: Boolean(llm?.configured),
      provider: llm?.provider || 'openrouter',
      model: llm?.model ?? null,
      fallbackModel: llm?.fallbackModel ?? null,
      streamingSupported: Boolean(llm?.streamingSupported),
    };
  } catch {
    return {
      reachable: false,
      llmConfigured: false,
      provider: 'openrouter',
      model: null,
      fallbackModel: null,
      streamingSupported: false,
    };
  } finally {
    clearTimeout(timeout);
  }
}
