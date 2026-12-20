import * as SecureStore from 'expo-secure-store';
import type { ApiResponse } from '@medonly/shared-types';

// Configure EXPO_PUBLIC_API_BASE_URL to your machine LAN IP when testing on a physical device
const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:5001/api/v1';

const REFRESH_KEY = 'medonly_refresh_token';
let accessToken: string | null = null;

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
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Client-Type': 'mobile',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && path !== '/auth/login' && path !== '/auth/refresh') {
    const refreshed = await mobileRefreshSession();
    if (refreshed && accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    }
  }

  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return (json?.data ?? (json as unknown)) as T;
}
