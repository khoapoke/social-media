import { http } from "@/shared/api";
import type { NotificationList } from "./types";

/** Hợp đồng API: be_docs/api/04-interactions-and-notifications.md */
export const notificationsApi = {
  list: (limit = 40) => http.get<NotificationList>("/notifications", { query: { limit } }),

  unreadCount: () =>
    http.get<NotificationList>("/notifications", { query: { limit: 1 } }).then((r) => r.unreadCount ?? 0),

  markRead: (id: string) => http.patch(`/notifications/${id}/read`),

  markAllRead: () => http.patch("/notifications/read-all"),
};
