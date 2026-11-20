const ACCESS_TOKEN_KEY = "weylume_access_token";
const REFRESH_TOKEN_KEY = "weylume_refresh_token";

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem(ACCESS_TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
  };
}

export function setStoredTokens(accessToken: string | null, refreshToken: string | null) {
  if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  else localStorage.removeItem(ACCESS_TOKEN_KEY);

  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  else localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const { refreshToken } = getStoredTokens();
      const res = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
      if (!res.ok) {
        setStoredTokens(null, null);
        return null;
      }
      const json = (await res.json()) as {
        data?: { accessToken?: string; refreshToken?: string };
      };
      const newAccess = json.data?.accessToken ?? null;
      const newRefresh = json.data?.refreshToken ?? null;
      setStoredTokens(newAccess, newRefresh);
      return newAccess;
    } catch {
      setStoredTokens(null, null);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(options.headers);

  if (!headers.has("Content-Type") && options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  let response = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && !options.skipAuthRefresh && !path.includes("/auth/login")) {
    const newAccessToken = await attemptTokenRefresh();
    if (newAccessToken) {
      headers.set("Authorization", `Bearer ${newAccessToken}`);
      response = await fetch(path, {
        ...options,
        headers,
        credentials: "include",
      });
    }
  }

  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    data?: T;
    meta?: unknown;
    message?: string;
    error?: { code?: string; message?: string };
  };

  if (!response.ok || payload.success === false) {
    throw new ApiClientError(
      response.status,
      payload.error?.code ?? "API_ERROR",
      payload.error?.message ?? "Yêu cầu thất bại"
    );
  }

  return payload.data as T;
}

export async function apiRequestFull<T, M = Record<string, unknown>>(
  path: string,
  options: RequestInit = {}
): Promise<{ data: T; meta?: M; message?: string }> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(options.headers);

  if (!headers.has("Content-Type") && options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    data: T;
    meta?: M;
    message?: string;
    error?: { code?: string; message?: string };
  };

  if (!response.ok || payload.success === false) {
    throw new ApiClientError(
      response.status,
      payload.error?.code ?? "API_ERROR",
      payload.error?.message ?? "Yêu cầu thất bại"
    );
  }

  return {
    data: payload.data,
    ...(payload.meta !== undefined ? { meta: payload.meta } : {}),
    ...(payload.message !== undefined ? { message: payload.message } : {}),
  };
}
