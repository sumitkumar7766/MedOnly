import type { ApiResponse } from '@medonly/shared-types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

// Access token lives strictly in memory (never localStorage/sessionStorage)
let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly errors: Array<{ field?: string; message: string }>;

  constructor(
    status: number,
    message: string,
    errors: Array<{ field?: string; message: string }> = [],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const json = (await res.json()) as ApiResponse<{ accessToken: string }>;
      const token = json.data?.accessToken ?? null;
      inMemoryAccessToken = token;
      return token;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh, headers, ...rest } = options;
  const finalHeaders = new Headers(headers);

  if (!(rest.body instanceof FormData) && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }
  if (inMemoryAccessToken) {
    finalHeaders.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  let response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: finalHeaders,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRefresh && path !== '/auth/login' && path !== '/auth/refresh') {
    const newToken = await refreshAccessToken();
    if (newToken) {
      finalHeaders.set('Authorization', `Bearer ${newToken}`);
      response = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: finalHeaders,
        credentials: 'include',
      });
    }
  }

  const json = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!response.ok) {
    throw new ApiClientError(
      response.status,
      json?.message || `Request failed (${response.status})`,
      json?.errors ?? [],
    );
  }

  return (json?.data ?? (json as unknown)) as T;
}

export function getApiBaseUrl(): string {
  return API_BASE;
}

export interface StreamAiChatHandlers {
  onMeta?: (data: Record<string, unknown>) => void;
  onTools?: (data: Record<string, unknown>) => void;
  onToken?: (delta: string) => void;
  onDone?: (data: Record<string, unknown>) => void;
  onError?: (message: string, status?: number) => void;
}

export async function streamAiChat(
  body: { message: string; conversationId?: string; city?: string; billId?: string },
  handlers: StreamAiChatHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const send = async () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    };
    if (inMemoryAccessToken) {
      headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }
    return fetch(`${API_BASE}/ai/chat/stream`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(body),
      signal,
    });
  };

  let res = await send();
  if (res.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      res = await send();
    }
  }

  if (!res.ok || !res.body) {
    const errJson = (await res.json().catch(() => null)) as { message?: string } | null;
    handlers.onError?.(
      errJson?.message || `AI assistant request failed (${res.status}).`,
      res.status,
    );
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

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
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(line.slice(5).trim()) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (currentEvent === 'meta') handlers.onMeta?.(parsed);
      else if (currentEvent === 'tools') handlers.onTools?.(parsed);
      else if (currentEvent === 'token') handlers.onToken?.(String(parsed.delta ?? ''));
      else if (currentEvent === 'done') handlers.onDone?.(parsed);
      else if (currentEvent === 'error') {
        handlers.onError?.(
          String(parsed.message || 'AI streaming failed.'),
          typeof parsed.status === 'number' ? parsed.status : undefined,
        );
      }
    }
  }
}
