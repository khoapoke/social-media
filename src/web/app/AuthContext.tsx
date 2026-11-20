import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, getStoredTokens, setStoredTokens } from "../shared/apiClient";
import type { AuthUser } from "../shared/types";

interface AuthResponsePayload {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    username: string;
    password: string;
    displayName: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiRequest<AuthUser>("/api/v1/auth/me");
      setUser(me);
    } catch {
      setUser(null);
      setStoredTokens(null, null);
    }
  }, []);

  useEffect(() => {
    const { accessToken, refreshToken } = getStoredTokens();
    if (!accessToken && !refreshToken) {
      setLoading(false);
      return;
    }
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await apiRequest<AuthResponsePayload>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
      skipAuthRefresh: true,
    });
    setStoredTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
  }, []);

  const register = useCallback(
    async (payload: {
      email: string;
      username: string;
      password: string;
      displayName: string;
    }) => {
      const res = await apiRequest<AuthResponsePayload>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
        skipAuthRefresh: true,
      });
      setStoredTokens(res.accessToken, res.refreshToken);
      setUser(res.user);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest("/api/v1/auth/logout", { method: "POST", skipAuthRefresh: true });
    } catch {
      // ignore
    } finally {
      setStoredTokens(null, null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
