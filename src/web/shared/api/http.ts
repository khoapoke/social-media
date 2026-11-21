import { ApiClientError } from "./errors";
import { tokenStorage } from "./tokenStorage";

export const API_BASE = "/api/v1";

type QueryValue = string | number | boolean | null | undefined;
type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface RequestOptions {
  method?: HttpMethod;
  /** Tự động JSON.stringify */
  body?: unknown;
  /** Bỏ qua các giá trị null/undefined */
  query?: Record<string, QueryValue>;
  headers?: HeadersInit;
  signal?: AbortSignal;
  /** Không tự refresh token khi gặp 401 (login/register/logout) */
  skipAuthRefresh?: boolean;
}

export interface ApiResult<T, M = Record<string, unknown>> {
  data: T;
  meta?: M;
  message?: string;
}

interface ApiEnvelope<T, M> {
  success?: boolean;
  data?: T;
  meta?: M;
  message?: string;
  error?: { code?: string; message?: string };
}

let unauthorizedHandler: (() => void) | null = null;

/** AuthProvider đăng ký hàm này để xóa phiên khi refresh token thất bại */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = path.startsWith("/api/") ? path : `${API_BASE}${path}`;
  if (!query) return url;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

// Gộp nhiều request 401 đồng thời thành 1 lần gọi /auth/refresh duy nhất
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const { refreshToken } = tokenStorage.get();
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
      if (!res.ok) {
        tokenStorage.clear();
        return null;
      }
      const json = (await res.json()) as ApiEnvelope<
        { accessToken?: string; refreshToken?: string },
        unknown
      >;
      const accessToken = json.data?.accessToken ?? null;
      tokenStorage.set(accessToken, json.data?.refreshToken ?? null);
      return accessToken;
    } catch {
      tokenStorage.clear();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function send(url: string, options: RequestOptions, accessToken: string | null): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  return fetch(url, {
    method: options.method ?? "GET",
    headers,
    credentials: "include",
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

/**
 * Hàm gọi API duy nhất của toàn bộ Frontend.
 * - Tự gắn Bearer token
 * - Gặp 401 -> refresh token 1 lần rồi gửi lại
 * - Bóc envelope { success, data, meta, message, error }
 */
export async function request<T, M = Record<string, unknown>>(
  path: string,
  options: RequestOptions = {}
): Promise<ApiResult<T, M>> {
  const url = buildUrl(path, options.query);
  let response = await send(url, options, tokenStorage.get().accessToken);

  if (response.status === 401 && !options.skipAuthRefresh) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      response = await send(url, options, newAccessToken);
    } else {
      unauthorizedHandler?.();
    }
  }

  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<T, M>;

  if (!response.ok || payload.success === false) {
    throw new ApiClientError(
      response.status,
      payload.error?.code ?? "API_ERROR",
      payload.error?.message ?? payload.message ?? "Yêu cầu thất bại"
    );
  }

  return {
    data: payload.data as T,
    ...(payload.meta !== undefined ? { meta: payload.meta } : {}),
    ...(payload.message !== undefined ? { message: payload.message } : {}),
  };
}

type ReadOptions = Omit<RequestOptions, "method" | "body">;

/** Các hàm tắt trả về thẳng `data` */
export const http = {
  get: <T>(path: string, options?: ReadOptions) =>
    request<T>(path, { ...options, method: "GET" }).then((r) => r.data),

  post: <T = unknown>(path: string, body?: unknown, options?: ReadOptions) =>
    request<T>(path, { ...options, method: "POST", body }).then((r) => r.data),

  patch: <T = unknown>(path: string, body?: unknown, options?: ReadOptions) =>
    request<T>(path, { ...options, method: "PATCH", body }).then((r) => r.data),

  delete: <T = unknown>(path: string, options?: ReadOptions) =>
    request<T>(path, { ...options, method: "DELETE" }).then((r) => r.data),
};
