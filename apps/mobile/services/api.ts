import * as SecureStore from 'expo-secure-store';
import type { ApiResponse } from '@medonly/shared-types';

// Configure EXPO_PUBLIC_API_BASE_URL to your machine LAN IP when testing on a physical device
const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://192.168.1.5:5001/api/v1';

const REFRESH_KEY = 'medonly_refresh_token';
let accessToken: string | null = null;

export function getApiBaseUrl(): string {
  return API_BASE;
}

export interface BackendHealthStatus {
  online: boolean;
  dbConnected: boolean;
  aiConfigured: boolean;
  aiProvider: string;
  aiModel: string | null;
  ocrConfigured: boolean;
}

export async function checkBackendHealth(): Promise<BackendHealthStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      database?: { connected?: boolean };
      ai?: { configured?: boolean; provider?: string; model?: string };
      ocr?: { configured?: boolean };
    } | null;
    if (!res.ok || !json?.success) {
      return {
        online: false,
        dbConnected: false,
        aiConfigured: false,
        aiProvider: 'none',
        aiModel: null,
        ocrConfigured: false,
      };
    }
    return {
      online: true,
      dbConnected: Boolean(json.database?.connected),
      aiConfigured: Boolean(json.ai?.configured),
      aiProvider: json.ai?.provider || 'none',
      aiModel: json.ai?.model || null,
      ocrConfigured: Boolean(json.ocr?.configured),
    };
  } catch {
    return {
      online: false,
      dbConnected: false,
      aiConfigured: false,
      aiProvider: 'none',
      aiModel: null,
      ocrConfigured: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function setSessionTokens(
  newAccessToken: string | null,
  newRefreshToken?: string | null,
): Promise<void> {
  accessToken = newAccessToken;
  if (newRefreshToken !== undefined) {
    if (newRefreshToken) {
      await SecureStore.setItemAsync(REFRESH_KEY, newRefreshToken);
    } else {
      await SecureStore.deleteItemAsync(REFRESH_KEY);
    }
  }
}

export async function getStoredRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function mobileRefreshSession(): Promise<boolean> {
  const stored = await getStoredRefreshToken();
  if (!stored) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
      },
      body: JSON.stringify({ refreshToken: stored }),
    });
    if (!res.ok) {
      await setSessionTokens(null, null);
      return false;
    }
    const json = (await res.json()) as ApiResponse<{
      accessToken: string;
      refreshToken?: string;
    }>;
    if (!json.data?.accessToken) return false;
    await setSessionTokens(json.data.accessToken, json.data.refreshToken ?? stored);
    return true;
  } catch {
    return false;
  }
}

export async function mobileApiRequest<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = path.startsWith('/ai/') ? 30000 : 15000, ...rest } = options;
  const headers: Record<string, string> = {
    'X-Client-Type': 'mobile',
    ...(rest.headers as Record<string, string> | undefined),
  };
  if (!(rest.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const doFetch = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let res: Response;
  try {
    res = await doFetch();
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out. Check your connection and try again.');
    }
    throw new Error(`Cannot reach MedOnly API at ${API_BASE}. Check Wi-Fi and server status.`);
  }

  if (res.status === 401 && path !== '/auth/login' && path !== '/auth/refresh') {
    const refreshed = await mobileRefreshSession();
    if (refreshed && accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
      res = await doFetch();
    }
  }

  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return (json?.data ?? (json as unknown)) as T;
}

export async function mobileUploadBill<T>(file: {
  uri: string;
  name: string;
  mimeType: string;
}): Promise<T> {
  const form = new FormData();
  form.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.mimeType,
  } as unknown as Blob);

  return mobileApiRequest<T>('/bills/upload', {
    method: 'POST',
    body: form,
    timeoutMs: 45000,
  });
}
