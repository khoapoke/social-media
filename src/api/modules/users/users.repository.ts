import {
  runReadQuery,
  runWriteQuery,
  toIsoString,
  toNeo4jInt,
  toNumber,
  withWriteTransaction,
} from "../../config/neo4j.js";
import type { AccountStatus, UserRole } from "../../config/jwt.js";

export type RelationshipStatus =
  | "SELF"
  | "FRIENDS"
  | "PENDING_SENT"
  | "PENDING_RECEIVED"
  | "BLOCKED_BY_ME"
  | "NONE";

export interface UserProfileView {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  role: UserRole;
  status: AccountStatus;
  friendCount: number;
  postCount: number;
  mutualFriendCount: number;
  relationshipStatus: RelationshipStatus;
  createdAt: string;
}

export interface UserSearchItem {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  mutualFriendCount: number;
  relationshipStatus: RelationshipStatus;
}

export interface SecurityLogItem {
  id: string;
  eventType: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface UpdateProfileParams {
  userId: string;
  displayName?: string;
  searchNormalized?: string;
  bio?: string;
  avatarUrl?: string | null;
  interests?: string[];
}

export class UsersRepository {
  async findBasicById(
    userId: string
  ): Promise<{ id: string; username: string; displayName: string; status: AccountStatus } | null> {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $userId })
      RETURN u.id AS id, u.username AS username, u.displayName AS displayName, u.status AS status
      LIMIT 1
      `,
      { userId }
    );
    const rec = result.records[0];
    if (!rec) return null;
    return {
      id: String(rec.get("id")),
      username: String(rec.get("username")),
      displayName: String(rec.get("displayName")),
      status: (rec.get("status") as AccountStatus) ?? "ACTIVE",
    };
  }

  async isBlockedBetween(viewerId: string, targetId: string): Promise<{
    blockedByMe: boolean;
    blockedByTarget: boolean;
  }> {
    const result = await runReadQuery(
      `
      MATCH (viewer:User { id: $viewerId }), (target:User { id: $targetId })
      RETURN EXISTS { (viewer)-[:BLOCKED]->(target) } AS blockedByMe,
             EXISTS { (target)-[:BLOCKED]->(viewer) } AS blockedByTarget
      `,
      { viewerId, targetId }
    );

    const rec = result.records[0];
    return {
      blockedByMe: Boolean(rec?.get("blockedByMe")),
      blockedByTarget: Boolean(rec?.get("blockedByTarget")),
    };
  }

  async getProfileById(viewerId: string, targetId: string): Promise<UserProfileView | null> {
    const result = await runReadQuery(
      `
      MATCH (target:User { id: $targetId })
      MATCH (viewer:User { id: $viewerId })
      WHERE NOT (target)-[:BLOCKED]->(viewer)
      OPTIONAL MATCH (target)-[:FRIENDS]-(friend:User { status: "ACTIVE" })
      WITH viewer, target, count(DISTINCT friend) AS friendCount
      OPTIONAL MATCH (target)-[:AUTHORED]->(p:Post { status: "ACTIVE" })
      WITH viewer, target, friendCount, count(DISTINCT p) AS postCount
      OPTIONAL MATCH (viewer)-[:FRIENDS]-(mutual:User { status: "ACTIVE" })-[:FRIENDS]-(target)
      WHERE viewer.id <> target.id
      WITH viewer, target, friendCount, postCount, count(DISTINCT mutual) AS mutualFriendCount
      OPTIONAL MATCH (viewer)-[:INVOLVED_IN]->(fp:FriendPair { status: "PENDING" })<-[:INVOLVED_IN]-(target)
      RETURN target,
             friendCount,
             postCount,
             mutualFriendCount,
             EXISTS { (viewer)-[:BLOCKED]->(target) } AS blockedByMe,
             EXISTS { (viewer)-[:FRIENDS]-(target) } AS isFriend,
             fp.requesterId AS pendingRequesterId
      LIMIT 1
      `,
      { viewerId, targetId }
    );

    const rec = result.records[0];
    if (!rec) return null;

    const props = (rec.get("target") as { properties: Record<string, unknown> }).properties;
    const isSelf = viewerId === targetId;
    const blockedByMe = Boolean(rec.get("blockedByMe"));
    const isFriend = Boolean(rec.get("isFriend"));
    const pendingRequesterId = rec.get("pendingRequesterId") as string | null;

    let relationshipStatus: RelationshipStatus = "NONE";
    if (isSelf) relationshipStatus = "SELF";
    else if (blockedByMe) relationshipStatus = "BLOCKED_BY_ME";
    else if (isFriend) relationshipStatus = "FRIENDS";
    else if (pendingRequesterId === viewerId) relationshipStatus = "PENDING_SENT";
    else if (pendingRequesterId === targetId) relationshipStatus = "PENDING_RECEIVED";

    return {
      id: String(props.id),
      username: String(props.username),
      displayName: String(props.displayName),
      bio: typeof props.bio === "string" ? props.bio : "",
      avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
      interests: Array.isArray(props.interests) ? props.interests.map(String) : [],
      role: (props.role as UserRole) ?? "USER",
      status: (props.status as AccountStatus) ?? "ACTIVE",
      friendCount: toNumber(rec.get("friendCount")),
      postCount: toNumber(rec.get("postCount")),
      mutualFriendCount: toNumber(rec.get("mutualFriendCount")),
      relationshipStatus,
      createdAt: toIsoString(props.createdAt) ?? new Date().toISOString(),
    };
  }

  async updateProfile(params: UpdateProfileParams): Promise<UserProfileView | null> {
    const sets: string[] = ["u.updatedAt = datetime()"];
    const queryParams: Record<string, unknown> = { userId: params.userId };

    if (params.displayName !== undefined) {
      sets.push("u.displayName = $displayName");
      queryParams.displayName = params.displayName;
    }
    if (params.searchNormalized !== undefined) {
      sets.push("u.searchNormalized = $searchNormalized");
      queryParams.searchNormalized = params.searchNormalized;
    }
    if (params.bio !== undefined) {
      sets.push("u.bio = $bio");
      queryParams.bio = params.bio;
    }
    if (params.avatarUrl !== undefined) {
      sets.push("u.avatarUrl = $avatarUrl");
      queryParams.avatarUrl = params.avatarUrl;
    }
    if (params.interests !== undefined) {
      sets.push("u.interests = $interests");
      queryParams.interests = params.interests;
    }

    await runWriteQuery(
      `
      MATCH (u:User { id: $userId })
      SET ${sets.join(", ")}
      RETURN u.id AS id
      `,
      queryParams
    );

    return this.getProfileById(params.userId, params.userId);
  }

  async searchUsers(
    viewerId: string,
    normalizedQuery: string,
    limit: number,
    offset: number
  ): Promise<UserSearchItem[]> {
    const result = await runReadQuery(
      `
      MATCH (viewer:User { id: $viewerId })
      MATCH (u:User { status: "ACTIVE" })
      WHERE u.id <> viewer.id
        AND NOT (viewer)-[:BLOCKED]->(u)
        AND NOT (u)-[:BLOCKED]->(viewer)
        AND ($q = "" OR u.searchNormalized CONTAINS $q)
      OPTIONAL MATCH (viewer)-[:FRIENDS]-(mutual:User { status: "ACTIVE" })-[:FRIENDS]-(u)
      WITH viewer, u, count(DISTINCT mutual) AS mutualFriendCount
      OPTIONAL MATCH (viewer)-[:INVOLVED_IN]->(fp:FriendPair { status: "PENDING" })<-[:INVOLVED_IN]-(u)
      RETURN u,
             mutualFriendCount,
             EXISTS { (viewer)-[:FRIENDS]-(u) } AS isFriend,
             fp.requesterId AS pendingRequesterId
      ORDER BY mutualFriendCount DESC, u.displayName ASC
      SKIP $offset
      LIMIT $limit
      `,
      {
        viewerId,
        q: normalizedQuery,
        offset: toNeo4jInt(offset),
        limit: toNeo4jInt(limit),
      }
    );

    return result.records.map((rec) => {
      const props = (rec.get("u") as { properties: Record<string, unknown> }).properties;
      const isFriend = Boolean(rec.get("isFriend"));
      const pendingRequesterId = rec.get("pendingRequesterId") as string | null;

      let relationshipStatus: RelationshipStatus = "NONE";
      if (isFriend) relationshipStatus = "FRIENDS";
      else if (pendingRequesterId === viewerId) relationshipStatus = "PENDING_SENT";
      else if (pendingRequesterId === String(props.id)) relationshipStatus = "PENDING_RECEIVED";

      return {
        id: String(props.id),
        username: String(props.username),
        displayName: String(props.displayName),
        bio: typeof props.bio === "string" ? props.bio : "",
        avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
        interests: Array.isArray(props.interests) ? props.interests.map(String) : [],
        mutualFriendCount: toNumber(rec.get("mutualFriendCount")),
        relationshipStatus,
      };
    });
  }

  async blockUser(viewerId: string, targetId: string): Promise<void> {
    await withWriteTransaction(async (tx) => {
      // Tạo cạnh BLOCKED đồng thời xóa quan hệ FRIENDS & hủy FriendPair PENDING giữa 2 người
      await tx.run(
        `
        MATCH (viewer:User { id: $viewerId }), (target:User { id: $targetId })
        MERGE (viewer)-[b:BLOCKED]->(target)
        ON CREATE SET b.createdAt = datetime()
        WITH viewer, target
        OPTIONAL MATCH (viewer)-[f:FRIENDS]-(target)
        DELETE f
        WITH viewer, target
        OPTIONAL MATCH (viewer)-[:INVOLVED_IN]->(fp:FriendPair)<-[:INVOLVED_IN]-(target)
        WHERE fp.status IN ["PENDING", "ACCEPTED"]
        SET fp.status = "CANCELLED", fp.updatedAt = datetime()
        `,
        { viewerId, targetId }
      );
    });
  }

  async unblockUser(viewerId: string, targetId: string): Promise<boolean> {
    const result = await runWriteQuery(
      `
      MATCH (viewer:User { id: $viewerId })-[b:BLOCKED]->(target:User { id: $targetId })
      DELETE b
      RETURN count(b) AS removed
      `,
      { viewerId, targetId }
    );
    return toNumber(result.records[0]?.get("removed")) > 0;
  }

  async listBlockedUsers(viewerId: string) {
    const result = await runReadQuery(
      `
      MATCH (viewer:User { id: $viewerId })-[b:BLOCKED]->(target:User)
      RETURN target.id AS id,
             target.username AS username,
             target.displayName AS displayName,
             target.avatarUrl AS avatarUrl,
             b.createdAt AS blockedAt
      ORDER BY b.createdAt DESC
      `,
      { viewerId }
    );

    return result.records.map((rec) => ({
      id: String(rec.get("id")),
      username: String(rec.get("username")),
      displayName: String(rec.get("displayName")),
      avatarUrl: (rec.get("avatarUrl") as string | null) ?? null,
      blockedAt: toIsoString(rec.get("blockedAt")) ?? new Date().toISOString(),
    }));
  }

  async getSecurityLogs(userId: string, limit: number): Promise<{
    logs: SecurityLogItem[];
    failedLoginsLast24h: number;
  }> {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $userId })-[:LOGGED_AUTH]->(e:AuthEvent)
      WITH u, e
      ORDER BY e.createdAt DESC
      WITH u, collect(e)[0..$limit] AS recentEvents
      OPTIONAL MATCH (u)-[:LOGGED_AUTH]->(failed:AuthEvent { eventType: "LOGIN_FAILED" })
      WHERE failed.createdAt >= datetime() - duration({ hours: 24 })
      RETURN recentEvents, count(failed) AS failedLoginsLast24h
      `,
      { userId, limit: toNeo4jInt(limit) }
    );

    const rec = result.records[0];
    if (!rec) {
      return { logs: [], failedLoginsLast24h: 0 };
    }

    const nodes = (rec.get("recentEvents") as Array<{ properties: Record<string, unknown> }>) ?? [];
    const logs: SecurityLogItem[] = nodes.map((node) => ({
      id: String(node.properties.id),
      eventType: String(node.properties.eventType),
      ipAddress: typeof node.properties.ipAddress === "string" ? node.properties.ipAddress : null,
      userAgent: typeof node.properties.userAgent === "string" ? node.properties.userAgent : null,
      createdAt: toIsoString(node.properties.createdAt) ?? new Date().toISOString(),
    }));

    return {
      logs,
      failedLoginsLast24h: toNumber(rec.get("failedLoginsLast24h")),
    };
  }
}

export const usersRepository = new UsersRepository();
