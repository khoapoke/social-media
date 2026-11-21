import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { setUnauthorizedHandler, tokenStorage } from "@/shared/api";
import { authApi } from "./api";
import type { AuthResponse, AuthUser, LoginInput, RegisterInput } from "./types";

interface AuthContextValue {
  user: AuthUser | null;
  /** true khi đang khôi phục phiên lúc mở trang */
  loading: boolean;
  isAdmin: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Refresh token hết hạn ở bất kỳ request nào -> đăng xuất phía client, guard tự chuyển về /login
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      setUser(await authApi.me());
    } catch {
      setUser(null);
      tokenStorage.clear();
    }
  }, []);

  useEffect(() => {
    if (!tokenStorage.hasAny()) {
      setLoading(false);
      return;
    }
    void refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const applySession = useCallback((res: AuthResponse) => {
    tokenStorage.set(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(
    async (input: LoginInput) => applySession(await authApi.login(input)),
    [applySession]
  );

  const register = useCallback(
    async (input: RegisterInput) => applySession(await authApi.register(input)),
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Bỏ qua lỗi mạng: phía client vẫn xóa phiên
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAdmin: user?.role === "ADMIN",
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải được dùng bên trong <AuthProvider>");
  return ctx;
}
