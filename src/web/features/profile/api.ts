import { http } from "@/shared/api";
import type {
  BlockedUserItem,
  SecurityLogResponse,
  SessionItem,
  UpdateProfileInput,
  UserProfileView,
} from "./types";

/** Hợp đồng API: be_docs/api/01-auth-and-users.md */
export const profileApi = {
  getProfile: (userId: string) => http.get<UserProfileView>(`/users/${userId}`),

  updateMyProfile: (input: UpdateProfileInput) => http.patch<UserProfileView>("/users/me/profile", input),

  blockUser: (userId: string) => http.post(`/users/${userId}/block`),

  unblockUser: (userId: string) => http.delete(`/users/${userId}/block`),

  listBlocked: () => http.get<BlockedUserItem[]>("/users/me/blocked"),

  getSecurityLogs: (limit = 20) =>
    http.get<SecurityLogResponse>("/users/me/security-logs", { query: { limit } }),

  listSessions: () => http.get<SessionItem[]>("/auth/sessions"),

  revokeSession: (sessionId: string) => http.delete(`/auth/sessions/${sessionId}`),

  logoutAll: () => http.post<{ revokedCount: number }>("/auth/logout-all"),
};
