import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { PublicUser, UserRole } from '@medonly/shared-types';
import { apiRequest, refreshAccessToken, setAccessToken } from '../services/api';
import i18n from '../i18n';

interface AuthContextValue {
  user: PublicUser | null;
  isLoading: boolean;
  login: (email: string, password: string, expectedRole?: UserRole) => Promise<PublicUser>;
  register: (payload: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: PublicUser }>('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
      setAccessToken(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const token = await refreshAccessToken();
        if (token && mounted) {
          const data = await apiRequest<{ user: PublicUser }>('/auth/me', {
            skipAuthRefresh: true,
          });
          if (mounted) setUser(data.user);
        }
      } catch {
        if (mounted) {
          setUser(null);
          setAccessToken(null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string, expectedRole?: UserRole) => {
    const data = await apiRequest<{ user: PublicUser; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, expectedRole }),
      skipAuthRefresh: true,
    });
    setAccessToken(data.accessToken);
    setUser(data.user);
    if (data.user.preferredLanguage) {
      void i18n.changeLanguage(data.user.preferredLanguage);
    }
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: { fullName: string; email: string; phone?: string; password: string }) => {
      const data = await apiRequest<{ user: PublicUser; accessToken: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuthRefresh: true,
      });
      setAccessToken(data.accessToken);
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
