import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { PublicUser } from '@medonly/shared-types';
import {
  getStoredRefreshToken,
  mobileApiRequest,
  mobileRefreshSession,
  setSessionTokens,
} from '../services/api';

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function MobileAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await mobileApiRequest<{ user: PublicUser }>('/auth/me');
      setUser(data.user);
    } catch {
      // leave user unchanged on transient offline error
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const refreshed = await mobileRefreshSession();
        if (refreshed && active) {
          const data = await mobileApiRequest<{ user: PublicUser }>('/auth/me');
          if (active) setUser(data.user);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await mobileApiRequest<{
      user: PublicUser;
      accessToken: string;
      refreshToken?: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await setSessionTokens(data.accessToken, data.refreshToken ?? null);
    setUser(data.user);
  }, []);

  const register = useCallback(
    async (fullName: string, email: string, password: string, phone?: string) => {
      const data = await mobileApiRequest<{
        user: PublicUser;
        accessToken: string;
        refreshToken?: string;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, phone }),
      });
      await setSessionTokens(data.accessToken, data.refreshToken ?? null);
      setUser(data.user);
    },
    [],
  );

  const logout = useCallback(async () => {
    const refreshToken = await getStoredRefreshToken();
    try {
      await mobileApiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } finally {
      await setSessionTokens(null, null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useMobileAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useMobileAuth must be used inside MobileAuthProvider');
  return ctx;
}
