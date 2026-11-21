import type { UserRole } from "@/shared/types";

/** Toàn bộ đường dẫn của ứng dụng — tránh viết cứng chuỗi URL rải rác */
export const ROUTES = {
  login: "/login",
  register: "/register",

  // Khu vực người dùng (UserLayout)
  feed: "/",
  friends: "/friends",
  notifications: "/notifications",
  profile: (userId: string) => `/profile/${userId}`,

  // Khu vực quản trị (AdminLayout)
  admin: {
    dashboard: "/admin",
    anomalies: "/admin/anomalies",
    users: "/admin/users",
    moderation: "/admin/moderation",
    auditLogs: "/admin/audit-logs",
    research: "/admin/research",
  },
} as const;

/** Trang mặc định sau khi đăng nhập theo vai trò */
export function homePathFor(role?: UserRole | null): string {
  return role === "ADMIN" ? ROUTES.admin.dashboard : ROUTES.feed;
}
