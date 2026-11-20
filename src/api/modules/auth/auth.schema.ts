import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ").max(255),
  username: z
    .string()
    .trim()
    .min(3, "Username phải có ít nhất 3 ký tự")
    .max(32, "Username tối đa 32 ký tự")
    .regex(/^[a-zA-Z0-9_]+$/, "Username chỉ được chứa chữ cái, chữ số và dấu gạch dưới"),
  password: z
    .string()
    .min(8, "Mật khẩu phải có ít nhất 8 ký tự")
    .max(128, "Mật khẩu quá dài"),
  displayName: z
    .string()
    .trim()
    .min(2, "Tên hiển thị phải có ít nhất 2 ký tự")
    .max(80, "Tên hiển thị tối đa 80 ký tự"),
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập email hoặc username"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
  newPassword: z
    .string()
    .min(8, "Mật khẩu mới phải có ít nhất 8 ký tự")
    .max(128, "Mật khẩu mới quá dài"),
});

export const sessionIdParamSchema = z.object({
  sessionId: z.string().uuid("sessionId không hợp lệ"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
