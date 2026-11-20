import { z } from "zod";

export const reportTargetTypeSchema = z.enum(["USER", "POST"]);
export const reportReasonSchema = z.enum([
  "SPAM",
  "HARASSMENT",
  "FAKE_ACCOUNT",
  "INAPPROPRIATE",
  "OTHER",
]);

export const createReportSchema = z.object({
  targetType: reportTargetTypeSchema,
  targetId: z.string().uuid("targetId không hợp lệ"),
  reason: reportReasonSchema,
  description: z.string().trim().max(500, "Mô tả tối đa 500 ký tự").optional().default(""),
});

export type ReportTargetType = z.infer<typeof reportTargetTypeSchema>;
export type ReportReason = z.infer<typeof reportReasonSchema>;
export type CreateReportInput = z.infer<typeof createReportSchema>;
