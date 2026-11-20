import {
  runReadQuery,
  runWriteQuery,
  toIsoString,
  toNeo4jInt,
  toNumber,
} from "../../config/neo4j.js";

export interface NotificationItem {
  id: string;
  type: string;
  actorId: string | null;
  targetId: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export class NotificationsRepository {
  async list(
    userId: string,
    limit: number,
    unreadOnly: boolean
  ): Promise<{ items: NotificationItem[]; unreadCount: number }> {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $userId })
      OPTIONAL MATCH (u)-[:RECEIVES]->(unread:Notification { isRead: false })
      WITH u, count(unread) AS unreadCount
      OPTIONAL MATCH (u)-[:RECEIVES]->(n:Notification)
      WHERE $unreadOnly = false OR n.isRead = false
      WITH unreadCount, n
      ORDER BY n.createdAt DESC
      WITH unreadCount, collect(n)[0..$limit] AS items
      RETURN unreadCount, items
      `,
      { userId, unreadOnly, limit: toNeo4jInt(limit) }
    );

    const rec = result.records[0];
    if (!rec) return { items: [], unreadCount: 0 };

    const rawItems =
      (rec.get("items") as Array<{ properties: Record<string, unknown> }> | null) ?? [];

    const items: NotificationItem[] = rawItems.map((node) => ({
      id: String(node.properties.id),
      type: String(node.properties.type),
      actorId: typeof node.properties.actorId === "string" ? node.properties.actorId : null,
      targetId: typeof node.properties.targetId === "string" ? node.properties.targetId : null,
      message: String(node.properties.message),
      isRead: Boolean(node.properties.isRead),
      createdAt: toIsoString(node.properties.createdAt) ?? new Date().toISOString(),
    }));

    return {
      items,
      unreadCount: toNumber(rec.get("unreadCount")),
    };
  }

  async markAsRead(userId: string, notificationId: string): Promise<boolean> {
    const result = await runWriteQuery(
      `
      MATCH (u:User { id: $userId })-[:RECEIVES]->(n:Notification { id: $notificationId })
      SET n.isRead = true
      RETURN count(n) AS updated
      `,
      { userId, notificationId }
    );
    return toNumber(result.records[0]?.get("updated")) > 0;
  }

  async markAllAsRead(userId: string): Promise<number> {
    const result = await runWriteQuery(
      `
      MATCH (u:User { id: $userId })-[:RECEIVES]->(n:Notification { isRead: false })
      SET n.isRead = true
      RETURN count(n) AS updated
      `,
      { userId }
    );
    return toNumber(result.records[0]?.get("updated"));
  }
}

export const notificationsRepository = new NotificationsRepository();
