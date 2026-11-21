export interface NotificationItem {
  id: string;
  type: string;
  actorId: string | null;
  targetId: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationList {
  items: NotificationItem[];
  unreadCount: number;
}
