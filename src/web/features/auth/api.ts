import { http } from "@/shared/api";
import type { AuthResponse, AuthUser, LoginInput, RegisterInput } from "./types";

/** Hợp đồng API: be_docs/api/01-auth-and-users.md */
export const authApi = {
  me: () => http.get<AuthUser>("/auth/me"),

  login: (input: LoginInput) =>
    http.post<AuthResponse>("/auth/login", input, { skipAuthRefresh: true }),

  register: (input: RegisterInput) =>
    http.post<AuthResponse>("/auth/register", input, { skipAuthRefresh: true }),

  logout: () => http.post("/auth/logout", undefined, { skipAuthRefresh: true }),
};
