import { z } from "zod";

export const adminUserIdParamSchema = z.object({
  userId: z.string().uuid("userId không hợp lệ"),
});

export const adminPostIdParamSchema = z.object({
  postId: z.string().uuid("postId không hợp lệ"),
});

export const adminReportIdParamSchema = z.object({
  reportId: z.string().uuid("reportId không hợp lệ"),
});

export const listAdminUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  role: z.enum(["USER", "ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "BANNED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "BANNED"]),
  suspendHours: z.coerce.number().int().min(1).max(24 * 365).optional(),
  reason: z.string().trim().min(3, "Vui lòng nhập lý do thao tác").max(500),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(["USER", "ADMIN"]),
  reason: z.string().trim().min(3, "Vui lòng nhập lý do thay đổi vai trò").max(500),
});

export const listAdminPostsQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  status: z.enum(["ACTIVE", "HIDDEN", "DELETED"]).optional(),
  onlyReported: z
    .enum(["true", "false"])
    .optional()
    .default("false")
    .transform((v) => v === "true"),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export const updatePostStatusSchema = z.object({
  status: z.enum(["ACTIVE", "HIDDEN", "DELETED"]),
  reason: z.string().trim().min(3, "Vui lòng nhập lý do kiểm duyệt").max(500),
});

export const listReportsQuerySchema = z.object({
  status: z.enum(["PENDING", "RESOLVED", "DISMISSED"]).optional(),
  targetType: z.enum(["USER", "POST"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export const resolveReportSchema = z.object({
  status: z.enum(["RESOLVED", "DISMISSED"]),
  resolutionNote: z.string().trim().min(2, "Vui lòng nhập ghi chú xử lý").max(500),
  hideTargetPost: z.boolean().optional().default(false),
});

export const listAnomaliesQuerySchema = z.object({
  filter: z.enum(["all", "flagged", "high_risk"]).optional().default("all"),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

export const createAnomalyReviewSchema = z.object({
  verdict: z.enum(["CONFIRMED_ANOMALY", "FALSE_POSITIVE"]),
  note: z.string().trim().min(2, "Vui lòng nhập ghi chú thẩm định").max(500),
  action: z.enum(["NONE", "SUSPEND_24H", "BAN"]).optional().default("NONE"),
});

export const simulateAttackSchema = z.object({
  userId: z.string().uuid("userId không hợp lệ"),
  scenario: z.enum(["BRUTE_FORCE", "FRIEND_SPAM", "CONTENT_SPAM", "BURST_INTERACTION"]),
  intensity: z.coerce.number().int().min(5).max(50).optional().default(15),
});

export const listAuditLogsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type ListAdminPostsQuery = z.infer<typeof listAdminPostsQuerySchema>;
export type UpdatePostStatusInput = z.infer<typeof updatePostStatusSchema>;
export type ListReportsQuery = z.infer<typeof listReportsQuerySchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
export type ListAnomaliesQuery = z.infer<typeof listAnomaliesQuerySchema>;
export type CreateAnomalyReviewInput = z.infer<typeof createAnomalyReviewSchema>;
export type SimulateAttackInput = z.infer<typeof simulateAttackSchema>;
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
