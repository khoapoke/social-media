import { http } from "@/shared/api";
import type { AccountStatus, ContentStatus, UserRole } from "@/shared/types";
import type {
  AdminOverviewResponse,
  AdminPostItem,
  AdminReportItem,
  AdminUserDetail,
  AdminUserItem,
  AnomalyFilter,
  AnomalyScanResponse,
  AuditLogItem,
  ReportStatus,
  SimulationScenario,
} from "./types";

/** Hợp đồng API: be_docs/api/05-admin-and-anomaly.md */
export const adminApi = {
  getOverview: () => http.get<AdminOverviewResponse>("/admin/overview"),

  scanAnomalies: (filter: AnomalyFilter = "all", limit = 50) =>
    http.get<AnomalyScanResponse>("/admin/anomalies", { query: { filter, limit } }),

  reviewAnomaly: (
    userId: string,
    body: {
      verdict: "CONFIRMED_ANOMALY" | "FALSE_POSITIVE";
      action: "NONE" | "SUSPEND_24H" | "BAN";
      note: string;
    }
  ) => http.post(`/admin/anomalies/${userId}/review`, body),

  simulateAttack: (body: { userId: string; scenario: SimulationScenario; intensity: number }) =>
    http.post<{ injectedEvents: number }>("/admin/simulate-attack", body),

  resetSimulation: () => http.delete<{ deletedEvents: number }>("/admin/simulate-attack"),

  listUsers: (params: { q?: string; role?: UserRole; status?: AccountStatus; limit?: number } = {}) =>
    http.get<AdminUserItem[]>("/admin/users", {
      query: {
        q: params.q || undefined,
        role: params.role,
        status: params.status,
        limit: params.limit ?? 50,
      },
    }),

  getUserDetail: (userId: string) => http.get<AdminUserDetail>(`/admin/users/${userId}`),

  updateUserStatus: (userId: string, body: { status: AccountStatus; suspendHours?: number; reason: string }) =>
    http.patch(`/admin/users/${userId}/status`, body),

  forceLogoutUser: (userId: string) =>
    http.post<{ userId: string; revokedCount: number }>(`/admin/users/${userId}/force-logout`),

  updateUserRole: (userId: string, body: { role: UserRole; reason: string }) =>
    http.patch(`/admin/users/${userId}/role`, body),

  listPosts: (params: { q?: string; status?: ContentStatus; onlyReported?: boolean; limit?: number } = {}) =>
    http.get<AdminPostItem[]>("/admin/posts", {
      query: {
        q: params.q || undefined,
        status: params.status,
        onlyReported: params.onlyReported ? "true" : "false",
        limit: params.limit ?? 40,
      },
    }),

  updatePostStatus: (postId: string, body: { status: ContentStatus; reason: string }) =>
    http.patch(`/admin/posts/${postId}/status`, body),

  listReports: (params: { status?: ReportStatus; limit?: number } = {}) =>
    http.get<AdminReportItem[]>("/admin/reports", {
      query: { status: params.status, limit: params.limit ?? 40 },
    }),

  resolveReport: (
    reportId: string,
    body: { status: "RESOLVED" | "DISMISSED"; resolutionNote: string; hideTargetPost: boolean }
  ) => http.patch(`/admin/reports/${reportId}`, body),

  listAuditLogs: (limit = 50) => http.get<AuditLogItem[]>("/admin/audit-logs", { query: { limit } }),
};
