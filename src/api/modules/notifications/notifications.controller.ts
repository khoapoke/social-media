import type { Request, Response } from "express";
import {
  notificationsService,
  type NotificationsService,
} from "./notifications.service.js";
import type { ListNotificationsQuery } from "./notifications.schema.js";

export class NotificationsController {
  constructor(private readonly service: NotificationsService = notificationsService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.list(
      req.user!.id,
      req.query as unknown as ListNotificationsQuery
    );
    res.status(200).json({ success: true, data });
  };

  markAsRead = async (req: Request, res: Response): Promise<void> => {
    await this.service.markAsRead(req.user!.id, String(req.params.notificationId));
    res.status(200).json({ success: true, message: "Đã đánh dấu đã đọc" });
  };

  markAllAsRead = async (req: Request, res: Response): Promise<void> => {
    const updatedCount = await this.service.markAllAsRead(req.user!.id);
    res.status(200).json({
      success: true,
      data: { updatedCount },
      message: "Đã đánh dấu tất cả thông báo là đã đọc",
    });
  };
}

export const notificationsController = new NotificationsController();
