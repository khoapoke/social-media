import { z } from "zod";

export const listNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .default("false")
    .transform((v) => v === "true"),
});

export const notificationIdParamSchema = z.object({
  notificationId: z.string().uuid("notificationId không hợp lệ"),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
