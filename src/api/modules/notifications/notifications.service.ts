import { NotFoundError } from "../../shared/errors/AppError.js";
import {
  notificationsRepository,
  type NotificationsRepository,
} from "./notifications.repository.js";
import type { ListNotificationsQuery } from "./notifications.schema.js";

export class NotificationsService {
  constructor(private readonly repo: NotificationsRepository = notificationsRepository) {}

  async list(userId: string, query: ListNotificationsQuery) {
    return this.repo.list(userId, query.limit, query.unreadOnly);
  }

  async markAsRead(userId: string, notificationId: string): Promise<void> {
    const updated = await this.repo.markAsRead(userId, notificationId);
    if (!updated) {
      throw new NotFoundError("Không tìm thấy thông báo");
    }
  }

  async markAllAsRead(userId: string): Promise<number> {
    return this.repo.markAllAsRead(userId);
  }
}

export const notificationsService = new NotificationsService();
