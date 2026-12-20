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
