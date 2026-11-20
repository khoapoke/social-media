import { z } from "zod";

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(2, "Tên hiển thị tối thiểu 2 ký tự").max(80).optional(),
    bio: z.string().trim().max(300, "Tiểu sử tối đa 300 ký tự").optional(),
    avatarUrl: z.string().trim().url("avatarUrl không hợp lệ").max(500).nullable().optional(),
    interests: z
      .array(z.string().trim().min(1).max(32))
      .max(10, "Tối đa 10 sở thích")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Cần ít nhất một trường để cập nhật hồ sơ",
  });

export const searchUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export const userIdParamSchema = z.object({
  userId: z.string().uuid("userId không hợp lệ"),
});

export const securityLogsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type SearchUsersQuery = z.infer<typeof searchUsersQuerySchema>;
export type SecurityLogsQuery = z.infer<typeof securityLogsQuerySchema>;
