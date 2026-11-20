import crypto from "node:crypto";
import type { AccountStatus, UserRole } from "../../config/jwt.js";
import {
  runReadQuery,
  toIsoString,
  toNeo4jInt,
  toNumber,
  withWriteTransaction,
} from "../../config/neo4j.js";
import {
  evaluateAccountAnomaly,
  type AnomalyScoreEvaluation,
  type RawAccountBehaviorMetrics,
} from "./anomaly.scoring.js";
import type { SimulateAttackInput } from "./admin.schema.js";

export interface AdminUserListItem {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: UserRole;
  status: AccountStatus;
  suspendedUntil: string | null;
  friendCount: number;
  postCount: number;
  pendingReportCount: number;
  mlAnomalyScore: number | null;
  mlAnomalyFlag: boolean | null;
  createdAt: string;
}

export interface AdminAnomalyAccountItem {
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    role: UserRole;
    status: AccountStatus;
    suspendedUntil: string | null;
  };
  metrics: RawAccountBehaviorMetrics;
  evaluation: AnomalyScoreEvaluation;
  mlScoredAt: string | null;
  latestReview: {
    id: string;
    verdict: string;
    note: string;
    action: string;
    createdAt: string;
    reviewerUsername: string | null;
  } | null;
}

export class AdminRepository {
  async writeAuditLogTx(
    tx: { run: (cypher: string, params?: Record<string, unknown>) => Promise<unknown> },
    params: {
      adminId: string;
      action: string;
      targetType: string;
      targetId: string;
      reason: string;
      metadataJson?: string;
    }
  ): Promise<void> {
    await tx.run(
      `
      MATCH (admin:User { id: $adminId })
      CREATE (al:AuditLog {
        id: $id,
        action: $action,
        targetType: $targetType,
        targetId: $targetId,
        reason: $reason,
        metadataJson: $metadataJson,
        createdAt: datetime()
      })
      CREATE (admin)-[:ADMIN_ACTION]->(al)
      `,
      {
        adminId: params.adminId,
        id: crypto.randomUUID(),
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        reason: params.reason,
        metadataJson: params.metadataJson ?? "{}",
      }
    );
  }

  async getSystemCounters() {
    const result = await runReadQuery(
      `
      CALL () {
        MATCH (u:User)
        RETURN count(u) AS totalUsers,
               count(CASE WHEN u.status = "ACTIVE" THEN 1 END) AS activeUsers,
               count(CASE WHEN u.status = "SUSPENDED" THEN 1 END) AS suspendedUsers,
               count(CASE WHEN u.status = "BANNED" THEN 1 END) AS bannedUsers
      }
      CALL () {
        MATCH (p:Post)
        RETURN count(CASE WHEN p.status = "ACTIVE" THEN 1 END) AS activePosts,
               count(CASE WHEN p.status = "HIDDEN" THEN 1 END) AS hiddenPosts
      }
      CALL () {
        MATCH (r:Report { status: "PENDING" })
        RETURN count(r) AS pendingReports
      }
      CALL () {
        MATCH (e:ActivityEvent)
        WHERE e.createdAt >= datetime() - duration({ hours: 24 })
        RETURN count(e) AS activityEvents24h
      }
      CALL () {
        MATCH (ae:AuthEvent { eventType: "LOGIN_FAILED" })
        WHERE ae.createdAt >= datetime() - duration({ hours: 24 })
        RETURN count(ae) AS failedLogins24h
      }
      RETURN totalUsers, activeUsers, suspendedUsers, bannedUsers,
             activePosts, hiddenPosts, pendingReports,
             activityEvents24h, failedLogins24h
      `
    );

    const rec = result.records[0];
    return {
      totalUsers: toNumber(rec?.get("totalUsers")),
      activeUsers: toNumber(rec?.get("activeUsers")),
      suspendedUsers: toNumber(rec?.get("suspendedUsers")),
      bannedUsers: toNumber(rec?.get("bannedUsers")),
      activePosts: toNumber(rec?.get("activePosts")),
      hiddenPosts: toNumber(rec?.get("hiddenPosts")),
      pendingReports: toNumber(rec?.get("pendingReports")),
      activityEvents24h: toNumber(rec?.get("activityEvents24h")),
      failedLogins24h: toNumber(rec?.get("failedLogins24h")),
    };
  }

  async listUsers(params: {
    normalizedQuery: string;
    role?: UserRole;
    status?: AccountStatus;
    limit: number;
    offset: number;
  }): Promise<AdminUserListItem[]> {
    const result = await runReadQuery(
      `
      MATCH (u:User)
      WHERE ($q = "" OR u.searchNormalized CONTAINS $q OR toLower(u.email) CONTAINS $q)
        AND ($role IS NULL OR u.role = $role)
        AND ($status IS NULL OR u.status = $status)
      RETURN u,
             COUNT { (u)-[:FRIENDS]-(:User) } AS friendCount,
             COUNT { (u)-[:AUTHORED]->(:Post { status: "ACTIVE" }) } AS postCount,
             COUNT { (:Report { status: "PENDING" })-[:TARGETS_USER]->(u) } AS pendingReportCount
      ORDER BY u.createdAt DESC
      SKIP $offset
      LIMIT $limit
      `,
      {
        q: params.normalizedQuery,
        role: params.role ?? null,
        status: params.status ?? null,
        offset: toNeo4jInt(params.offset),
        limit: toNeo4jInt(params.limit),
      }
    );

    return result.records.map((rec) => {
      const p = (rec.get("u") as { properties: Record<string, unknown> }).properties;
      return {
        id: String(p.id),
        email: String(p.email),
        username: String(p.username),
        displayName: String(p.displayName),
        role: (p.role as UserRole) ?? "USER",
        status: (p.status as AccountStatus) ?? "ACTIVE",
        suspendedUntil: toIsoString(p.suspendedUntil),
        friendCount: toNumber(rec.get("friendCount")),
        postCount: toNumber(rec.get("postCount")),
        pendingReportCount: toNumber(rec.get("pendingReportCount")),
        mlAnomalyScore: p.mlAnomalyScore != null ? toNumber(p.mlAnomalyScore) : null,
        mlAnomalyFlag: typeof p.mlAnomalyFlag === "boolean" ? p.mlAnomalyFlag : null,
        createdAt: toIsoString(p.createdAt) ?? new Date().toISOString(),
      };
    });
  }

  async getUserDetail(userId: string) {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $userId })
      OPTIONAL MATCH (u)-[:LOGGED_AUTH]->(ae:AuthEvent)
      WITH u, ae ORDER BY ae.createdAt DESC
      WITH u, collect(ae)[0..15] AS authEvents
      OPTIONAL MATCH (u)-[:PERFORMED]->(act:ActivityEvent)
      WITH u, authEvents, act ORDER BY act.createdAt DESC
      WITH u, authEvents, collect(act)[0..20] AS activityEvents
      OPTIONAL MATCH (ar:AnomalyReview)-[:REVIEWS]->(u)
      OPTIONAL MATCH (revAdmin:User)-[:CREATED_REVIEW]->(ar)
      WITH u, authEvents, activityEvents, ar, revAdmin ORDER BY ar.createdAt DESC
      WITH u, authEvents, activityEvents,
           collect(CASE WHEN ar IS NULL THEN NULL ELSE {
             id: ar.id,
             verdict: ar.verdict,
             note: ar.note,
             action: ar.action,
             createdAt: toString(ar.createdAt),
             reviewerUsername: revAdmin.username
           } END)[0..10] AS reviews
      RETURN u,
             COUNT { (u)-[:FRIENDS]-(:User) } AS friendCount,
             COUNT { (u)-[:AUTHORED]->(:Post { status: "ACTIVE" }) } AS postCount,
             COUNT { (u)-[:HAS_SESSION]->(s:Session) WHERE s.revokedAt IS NULL AND s.expiresAt > datetime() } AS activeSessionCount,
             authEvents,
             activityEvents,
             reviews
      LIMIT 1
      `,
      { userId }
    );

    const rec = result.records[0];
    if (!rec) return null;

    const p = (rec.get("u") as { properties: Record<string, unknown> }).properties;
    const authNodes =
      (rec.get("authEvents") as Array<{ properties: Record<string, unknown> }> | null) ?? [];
    const actNodes =
      (rec.get("activityEvents") as Array<{ properties: Record<string, unknown> }> | null) ?? [];
    const rawReviews = (rec.get("reviews") as Array<Record<string, unknown> | null> | null) ?? [];

    return {
      id: String(p.id),
      email: String(p.email),
      username: String(p.username),
      displayName: String(p.displayName),
      bio: typeof p.bio === "string" ? p.bio : "",
      interests: Array.isArray(p.interests) ? p.interests.map(String) : [],
      role: (p.role as UserRole) ?? "USER",
      status: (p.status as AccountStatus) ?? "ACTIVE",
      suspendedUntil: toIsoString(p.suspendedUntil),
      mlAnomalyScore: p.mlAnomalyScore != null ? toNumber(p.mlAnomalyScore) : null,
      mlAnomalyFlag: typeof p.mlAnomalyFlag === "boolean" ? p.mlAnomalyFlag : null,
      mlScoredAt: toIsoString(p.mlScoredAt),
      createdAt: toIsoString(p.createdAt) ?? new Date().toISOString(),
      friendCount: toNumber(rec.get("friendCount")),
      postCount: toNumber(rec.get("postCount")),
      activeSessionCount: toNumber(rec.get("activeSessionCount")),
      recentAuthEvents: authNodes.map((n) => ({
        id: String(n.properties.id),
        eventType: String(n.properties.eventType),
        ipAddress: typeof n.properties.ipAddress === "string" ? n.properties.ipAddress : null,
        isSimulated: Boolean(n.properties.isSimulated),
        createdAt: toIsoString(n.properties.createdAt) ?? new Date().toISOString(),
      })),
      recentActivityEvents: actNodes.map((n) => ({
        id: String(n.properties.id),
        eventType: String(n.properties.eventType),
        targetId: typeof n.properties.targetId === "string" ? n.properties.targetId : null,
        isSimulated: Boolean(n.properties.isSimulated),
        createdAt: toIsoString(n.properties.createdAt) ?? new Date().toISOString(),
      })),
      anomalyReviews: rawReviews.filter((r): r is Record<string, unknown> => r !== null),
    };
  }

  async updateUserStatus(params: {
    adminId: string;
    targetUserId: string;
    status: AccountStatus;
    suspendedUntil: string | null;
    reason: string;
  }): Promise<boolean> {
    return withWriteTransaction(async (tx) => {
      const updated = await tx.run(
        `
        MATCH (u:User { id: $targetUserId })
        SET u.status = $status,
            u.suspendedUntil = CASE WHEN $suspendedUntil IS NULL THEN null ELSE datetime($suspendedUntil) END,
            u.updatedAt = datetime()
        RETURN u.id AS id
        `,
        {
          targetUserId: params.targetUserId,
          status: params.status,
          suspendedUntil: params.suspendedUntil,
        }
      );

      if (updated.records.length === 0) return false;

      if (params.status === "SUSPENDED" || params.status === "BANNED") {
        await tx.run(
          `
          MATCH (u:User { id: $targetUserId })-[:HAS_SESSION]->(s:Session)
          WHERE s.revokedAt IS NULL
          SET s.revokedAt = datetime()
          `,
          { targetUserId: params.targetUserId }
        );
      }

      await this.writeAuditLogTx(tx, {
        adminId: params.adminId,
        action: `USER_STATUS_${params.status}`,
        targetType: "USER",
        targetId: params.targetUserId,
        reason: params.reason,
        metadataJson: JSON.stringify({
          status: params.status,
          suspendedUntil: params.suspendedUntil,
        }),
      });

      return true;
    });
  }

  async forceLogoutUser(adminId: string, targetUserId: string, reason: string): Promise<number | null> {
    return withWriteTransaction(async (tx) => {
      const exists = await tx.run(
        `MATCH (u:User { id: $targetUserId }) RETURN u.id AS id LIMIT 1`,
        { targetUserId }
      );
      if (exists.records.length === 0) return null;

      const res = await tx.run(
        `
        MATCH (u:User { id: $targetUserId })-[:HAS_SESSION]->(s:Session)
        WHERE s.revokedAt IS NULL
        SET s.revokedAt = datetime()
        RETURN count(s) AS revokedCount
        `,
        { targetUserId }
      );

      const revokedCount = toNumber(res.records[0]?.get("revokedCount"));
      await this.writeAuditLogTx(tx, {
        adminId,
        action: "USER_FORCE_LOGOUT",
        targetType: "USER",
        targetId: targetUserId,
        reason,
        metadataJson: JSON.stringify({ revokedCount }),
      });

      return revokedCount;
    });
  }

  async updateUserRole(params: {
    adminId: string;
    targetUserId: string;
    role: UserRole;
    reason: string;
  }): Promise<boolean> {
    return withWriteTransaction(async (tx) => {
      const res = await tx.run(
        `
        MATCH (u:User { id: $targetUserId })
        SET u.role = $role, u.updatedAt = datetime()
        RETURN u.id AS id
        `,
        { targetUserId: params.targetUserId, role: params.role }
      );
      if (res.records.length === 0) return false;

      await this.writeAuditLogTx(tx, {
        adminId: params.adminId,
        action: `USER_ROLE_${params.role}`,
        targetType: "USER",
        targetId: params.targetUserId,
        reason: params.reason,
      });
      return true;
    });
  }

  async listPosts(params: {
    q: string;
    status?: "ACTIVE" | "HIDDEN" | "DELETED";
    onlyReported: boolean;
    limit: number;
    offset: number;
  }) {
    const result = await runReadQuery(
      `
      MATCH (author:User)-[:AUTHORED]->(p:Post)
      WITH author, p,
           COUNT { (:Report { status: "PENDING" })-[:TARGETS_POST]->(p) } AS pendingReportCount
      WHERE ($q = "" OR toLower(p.content) CONTAINS toLower($q) OR toLower(author.username) CONTAINS toLower($q))
        AND ($status IS NULL OR p.status = $status)
        AND ($onlyReported = false OR pendingReportCount > 0)
      RETURN p, author, pendingReportCount,
             COUNT { (:User)-[:LIKED]->(p) } AS likeCount,
             COUNT { (p)-[:HAS_COMMENT]->(:Comment { status: "ACTIVE" }) } AS commentCount
      ORDER BY pendingReportCount DESC, p.createdAt DESC
      SKIP $offset
      LIMIT $limit
      `,
      {
        q: params.q,
        status: params.status ?? null,
        onlyReported: params.onlyReported,
        offset: toNeo4jInt(params.offset),
        limit: toNeo4jInt(params.limit),
      }
    );

    return result.records.map((rec) => {
      const p = (rec.get("p") as { properties: Record<string, unknown> }).properties;
      const a = (rec.get("author") as { properties: Record<string, unknown> }).properties;
      return {
        id: String(p.id),
        content: String(p.content),
        visibility: String(p.visibility),
        status: String(p.status),
        likeCount: toNumber(rec.get("likeCount")),
        commentCount: toNumber(rec.get("commentCount")),
        pendingReportCount: toNumber(rec.get("pendingReportCount")),
        createdAt: toIsoString(p.createdAt) ?? new Date().toISOString(),
        author: {
          id: String(a.id),
          username: String(a.username),
          displayName: String(a.displayName),
          status: String(a.status),
        },
      };
    });
  }

  async updatePostStatus(params: {
    adminId: string;
    postId: string;
    status: "ACTIVE" | "HIDDEN" | "DELETED";
    reason: string;
  }): Promise<boolean> {
    return withWriteTransaction(async (tx) => {
      const res = await tx.run(
        `
        MATCH (p:Post { id: $postId })
        SET p.status = $status, p.updatedAt = datetime()
        RETURN p.id AS id
        `,
        { postId: params.postId, status: params.status }
      );
      if (res.records.length === 0) return false;

      await this.writeAuditLogTx(tx, {
        adminId: params.adminId,
        action: `POST_STATUS_${params.status}`,
        targetType: "POST",
        targetId: params.postId,
        reason: params.reason,
      });
      return true;
    });
  }

  async listReports(params: {
    status?: "PENDING" | "RESOLVED" | "DISMISSED";
    targetType?: "USER" | "POST";
    limit: number;
    offset: number;
  }) {
    const result = await runReadQuery(
      `
      MATCH (reporter:User)-[:SUBMITTED]->(r:Report)
      WHERE ($status IS NULL OR r.status = $status)
        AND ($targetType IS NULL OR r.targetType = $targetType)
      OPTIONAL MATCH (r)-[:TARGETS_USER]->(tu:User)
      OPTIONAL MATCH (r)-[:TARGETS_POST]->(tp:Post)
      RETURN r, reporter, tu, tp
      ORDER BY CASE WHEN r.status = "PENDING" THEN 0 ELSE 1 END, r.createdAt DESC
      SKIP $offset
      LIMIT $limit
      `,
      {
        status: params.status ?? null,
        targetType: params.targetType ?? null,
        offset: toNeo4jInt(params.offset),
        limit: toNeo4jInt(params.limit),
      }
    );

    return result.records.map((rec) => {
      const r = (rec.get("r") as { properties: Record<string, unknown> }).properties;
      const rep = (rec.get("reporter") as { properties: Record<string, unknown> }).properties;
      const tu = rec.get("tu") as { properties: Record<string, unknown> } | null;
      const tp = rec.get("tp") as { properties: Record<string, unknown> } | null;

      return {
        id: String(r.id),
        targetType: String(r.targetType),
        targetId: String(r.targetId),
        reason: String(r.reason),
        description: String(r.description ?? ""),
        status: String(r.status),
        resolutionNote: typeof r.resolutionNote === "string" ? r.resolutionNote : null,
        createdAt: toIsoString(r.createdAt) ?? new Date().toISOString(),
        reporter: {
          id: String(rep.id),
          username: String(rep.username),
          displayName: String(rep.displayName),
        },
        targetPreview: tu
          ? { username: String(tu.properties.username), displayName: String(tu.properties.displayName), status: String(tu.properties.status) }
          : tp
            ? { content: String(tp.properties.content).slice(0, 140), status: String(tp.properties.status) }
            : null,
      };
    });
  }

  async resolveReport(params: {
    adminId: string;
    reportId: string;
    status: "RESOLVED" | "DISMISSED";
    resolutionNote: string;
    hideTargetPost: boolean;
  }): Promise<boolean> {
    return withWriteTransaction(async (tx) => {
      const res = await tx.run(
        `
        MATCH (r:Report { id: $reportId })
        SET r.status = $status,
            r.resolutionNote = $resolutionNote,
            r.resolvedBy = $adminId,
            r.updatedAt = datetime()
        RETURN r.targetType AS targetType, r.targetId AS targetId
        `,
        {
          reportId: params.reportId,
          status: params.status,
          resolutionNote: params.resolutionNote,
          adminId: params.adminId,
        }
      );

      const rec = res.records[0];
      if (!rec) return false;

      if (params.hideTargetPost && rec.get("targetType") === "POST") {
        await tx.run(
          `
          MATCH (p:Post { id: $postId })
          SET p.status = "HIDDEN", p.updatedAt = datetime()
          `,
          { postId: String(rec.get("targetId")) }
        );
      }

      await this.writeAuditLogTx(tx, {
        adminId: params.adminId,
        action: `REPORT_${params.status}`,
        targetType: "REPORT",
        targetId: params.reportId,
        reason: params.resolutionNote,
        metadataJson: JSON.stringify({ hideTargetPost: params.hideTargetPost }),
      });

      return true;
    });
  }

  async scanAccountAnomalies(): Promise<AdminAnomalyAccountItem[]> {
    const result = await runReadQuery(
      `
      MATCH (u:User)
      WITH u,
           datetime() - duration({ hours: 1 }) AS cutoff1h,
           datetime() - duration({ hours: 24 }) AS cutoff24h
      CALL (u, cutoff1h, cutoff24h) {
        OPTIONAL MATCH (u)-[:LOGGED_AUTH]->(ae:AuthEvent { eventType: "LOGIN_FAILED" })
        WHERE ae.createdAt >= cutoff24h
        RETURN count(CASE WHEN ae.createdAt >= cutoff1h THEN 1 END) AS failedLogins1h,
               count(ae) AS failedLogins24h
      }
      CALL (u, cutoff1h, cutoff24h) {
        OPTIONAL MATCH (u)-[:PERFORMED]->(ev:ActivityEvent)
        WHERE ev.createdAt >= cutoff24h
        RETURN count(CASE WHEN ev.eventType = "FRIEND_REQUEST_SENT" AND ev.createdAt >= cutoff1h THEN 1 END) AS friendRequests1h,
               count(CASE WHEN ev.eventType = "FRIEND_REQUEST_SENT" THEN 1 END) AS friendRequests24h,
               count(DISTINCT CASE WHEN ev.eventType = "FRIEND_REQUEST_SENT" AND ev.createdAt >= cutoff1h THEN ev.targetId END) AS distinctFriendTargets1h,
               count(CASE WHEN ev.eventType = "POST_CREATED" AND ev.createdAt >= cutoff1h THEN 1 END) AS posts1h,
               count(CASE WHEN ev.eventType = "POST_CREATED" THEN 1 END) AS posts24h,
               count(CASE WHEN ev.eventType = "COMMENT_CREATED" AND ev.createdAt >= cutoff1h THEN 1 END) AS comments1h,
               count(CASE WHEN ev.eventType = "COMMENT_CREATED" THEN 1 END) AS comments24h,
               count(DISTINCT CASE WHEN ev.eventType = "COMMENT_CREATED" AND ev.createdAt >= cutoff1h THEN ev.targetId END) AS distinctCommentTargets1h,
               count(CASE WHEN ev.eventType = "POST_LIKED" AND ev.createdAt >= cutoff1h THEN 1 END) AS likes1h,
               count(CASE WHEN ev.eventType = "POST_LIKED" THEN 1 END) AS likes24h
      }
      CALL (u) {
        OPTIONAL MATCH (r:Report { status: "PENDING" })-[:TARGETS_USER]->(u)
        RETURN count(r) AS pendingReportsCount
      }
      CALL (u) {
        OPTIONAL MATCH (ar:AnomalyReview)-[:REVIEWS]->(u)
        OPTIONAL MATCH (revAdmin:User)-[:CREATED_REVIEW]->(ar)
        WITH ar, revAdmin
        ORDER BY ar.createdAt DESC
        LIMIT 1
        RETURN ar, revAdmin.username AS reviewerUsername
      }
      RETURN u,
             failedLogins1h, failedLogins24h,
             friendRequests1h, friendRequests24h, distinctFriendTargets1h,
             posts1h, posts24h,
             comments1h, comments24h, distinctCommentTargets1h,
             likes1h, likes24h,
             pendingReportsCount,
             ar, reviewerUsername
      `
    );

    const items: AdminAnomalyAccountItem[] = result.records.map((rec) => {
      const p = (rec.get("u") as { properties: Record<string, unknown> }).properties;
      const metrics: RawAccountBehaviorMetrics = {
        failedLogins1h: toNumber(rec.get("failedLogins1h")),
        failedLogins24h: toNumber(rec.get("failedLogins24h")),
        friendRequests1h: toNumber(rec.get("friendRequests1h")),
        friendRequests24h: toNumber(rec.get("friendRequests24h")),
        distinctFriendTargets1h: toNumber(rec.get("distinctFriendTargets1h")),
        posts1h: toNumber(rec.get("posts1h")),
        posts24h: toNumber(rec.get("posts24h")),
        comments1h: toNumber(rec.get("comments1h")),
        comments24h: toNumber(rec.get("comments24h")),
        distinctCommentTargets1h: toNumber(rec.get("distinctCommentTargets1h")),
        likes1h: toNumber(rec.get("likes1h")),
        likes24h: toNumber(rec.get("likes24h")),
        pendingReportsCount: toNumber(rec.get("pendingReportsCount")),
        mlAnomalyScore: p.mlAnomalyScore != null ? toNumber(p.mlAnomalyScore) : null,
        mlAnomalyFlag: typeof p.mlAnomalyFlag === "boolean" ? p.mlAnomalyFlag : null,
      };

      const evaluation = evaluateAccountAnomaly(metrics);
      const arNode = rec.get("ar") as { properties: Record<string, unknown> } | null;
      const reviewerUsername = rec.get("reviewerUsername") as string | null;

      return {
        user: {
          id: String(p.id),
          email: String(p.email),
          username: String(p.username),
          displayName: String(p.displayName),
          role: (p.role as UserRole) ?? "USER",
          status: (p.status as AccountStatus) ?? "ACTIVE",
          suspendedUntil: toIsoString(p.suspendedUntil),
        },
        metrics,
        evaluation,
        mlScoredAt: toIsoString(p.mlScoredAt),
        latestReview: arNode
          ? {
              id: String(arNode.properties.id),
              verdict: String(arNode.properties.verdict),
              note: String(arNode.properties.note ?? ""),
              action: String(arNode.properties.action ?? "NONE"),
              createdAt: toIsoString(arNode.properties.createdAt) ?? new Date().toISOString(),
              reviewerUsername,
            }
          : null,
      };
    });

    items.sort((a, b) => {
      if (b.evaluation.finalScore !== a.evaluation.finalScore) {
        return b.evaluation.finalScore - a.evaluation.finalScore;
      }
      return b.evaluation.totalEvents1h - a.evaluation.totalEvents1h;
    });

    return items;
  }

  async createAnomalyReview(params: {
    adminId: string;
    targetUserId: string;
    verdict: "CONFIRMED_ANOMALY" | "FALSE_POSITIVE";
    note: string;
    action: "NONE" | "SUSPEND_24H" | "BAN";
  }): Promise<{ reviewId: string } | null> {
    return withWriteTransaction(async (tx) => {
      const check = await tx.run(
        `MATCH (u:User { id: $targetUserId }) RETURN u.id AS id LIMIT 1`,
        { targetUserId: params.targetUserId }
      );
      if (check.records.length === 0) return null;

      const reviewId = crypto.randomUUID();
      await tx.run(
        `
        MATCH (admin:User { id: $adminId }), (u:User { id: $targetUserId })
        CREATE (ar:AnomalyReview {
          id: $reviewId,
          verdict: $verdict,
          note: $note,
          action: $action,
          createdAt: datetime()
        })
        CREATE (admin)-[:CREATED_REVIEW]->(ar)
        CREATE (ar)-[:REVIEWS]->(u)
        `,
        {
          adminId: params.adminId,
          targetUserId: params.targetUserId,
          reviewId,
          verdict: params.verdict,
          note: params.note,
          action: params.action,
        }
      );

      if (params.action === "SUSPEND_24H") {
        const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        await tx.run(
          `
          MATCH (u:User { id: $targetUserId })
          SET u.status = "SUSPENDED", u.suspendedUntil = datetime($until), u.updatedAt = datetime()
          WITH u
          OPTIONAL MATCH (u)-[:HAS_SESSION]->(s:Session)
          WHERE s.revokedAt IS NULL
          SET s.revokedAt = datetime()
          `,
          { targetUserId: params.targetUserId, until }
        );
      } else if (params.action === "BAN") {
        await tx.run(
          `
          MATCH (u:User { id: $targetUserId })
          SET u.status = "BANNED", u.suspendedUntil = null, u.updatedAt = datetime()
          WITH u
          OPTIONAL MATCH (u)-[:HAS_SESSION]->(s:Session)
          WHERE s.revokedAt IS NULL
          SET s.revokedAt = datetime()
          `,
          { targetUserId: params.targetUserId }
        );
      }

      await this.writeAuditLogTx(tx, {
        adminId: params.adminId,
        action: `ANOMALY_REVIEW_${params.verdict}`,
        targetType: "USER",
        targetId: params.targetUserId,
        reason: params.note,
        metadataJson: JSON.stringify({ reviewId, verdict: params.verdict, action: params.action }),
      });

      return { reviewId };
    });
  }

  async simulateAttackEvents(adminId: string, input: SimulateAttackInput): Promise<number | null> {
    return withWriteTransaction(async (tx) => {
      const check = await tx.run(
        `MATCH (u:User { id: $userId }) RETURN u.id AS id LIMIT 1`,
        { userId: input.userId }
      );
      if (check.records.length === 0) return null;

      const indices = Array.from({ length: input.intensity }, (_, i) => i);

      if (input.scenario === "BRUTE_FORCE") {
        const rows = indices.map((i) => ({
          id: crypto.randomUUID(),
          minutesAgo: Math.min(i, 45),
        }));
        await tx.run(
          `
          MATCH (u:User { id: $userId })
          UNWIND $rows AS row
          CREATE (e:AuthEvent {
            id: row.id,
            eventType: "LOGIN_FAILED",
            ipAddress: "198.51.100.42",
            userAgent: "WeylumeSimulator/1.0",
            isSimulated: true,
            createdAt: datetime() - duration({ minutes: row.minutesAgo })
          })
          CREATE (u)-[:LOGGED_AUTH]->(e)
          `,
          { userId: input.userId, rows }
        );
      } else {
        const rows = indices.map((i) => {
          let eventType = "FRIEND_REQUEST_SENT";
          if (input.scenario === "CONTENT_SPAM") {
            eventType = i % 3 === 0 ? "POST_CREATED" : "COMMENT_CREATED";
          } else if (input.scenario === "BURST_INTERACTION") {
            const types = ["POST_LIKED", "COMMENT_CREATED", "FRIEND_REQUEST_SENT", "POST_CREATED"];
            eventType = types[i % types.length]!;
          }
          return {
            id: crypto.randomUUID(),
            eventType,
            targetId: `sim-target-${i + 1}`,
            minutesAgo: Math.min(i, 40),
          };
        });

        await tx.run(
          `
          MATCH (u:User { id: $userId })
          UNWIND $rows AS row
          CREATE (e:ActivityEvent {
            id: row.id,
            eventType: row.eventType,
            targetId: row.targetId,
            isSimulated: true,
            createdAt: datetime() - duration({ minutes: row.minutesAgo })
          })
          CREATE (u)-[:PERFORMED]->(e)
          `,
          { userId: input.userId, rows }
        );
      }

      await this.writeAuditLogTx(tx, {
        adminId,
        action: `SIMULATE_${input.scenario}`,
        targetType: "USER",
        targetId: input.userId,
        reason: `Mô phỏng kịch bản ${input.scenario} (${input.intensity} sự kiện) phục vụ kiểm thử/demo`,
        metadataJson: JSON.stringify(input),
      });

      return input.intensity;
    });
  }

  async resetSimulatedEvents(adminId: string): Promise<number> {
    return withWriteTransaction(async (tx) => {
      const res = await tx.run(
        `
        OPTIONAL MATCH (ae:AuthEvent { isSimulated: true })
        WITH collect(ae) AS authNodes
        OPTIONAL MATCH (ev:ActivityEvent { isSimulated: true })
        WITH authNodes, collect(ev) AS actNodes
        WITH authNodes + actNodes AS allSim
        UNWIND allSim AS n
        DETACH DELETE n
        RETURN count(n) AS deletedCount
        `
      );
      const deletedCount = toNumber(res.records[0]?.get("deletedCount"));

      await this.writeAuditLogTx(tx, {
        adminId,
        action: "SIMULATE_RESET",
        targetType: "SYSTEM",
        targetId: "simulated-events",
        reason: `Xóa ${deletedCount} sự kiện mô phỏng sau khi demo`,
      });
      return deletedCount;
    });
  }

  async listAuditLogs(limit: number, offset: number) {
    const result = await runReadQuery(
      `
      MATCH (admin:User)-[:ADMIN_ACTION]->(al:AuditLog)
      RETURN al, admin
      ORDER BY al.createdAt DESC
      SKIP $offset
      LIMIT $limit
      `,
      { offset: toNeo4jInt(offset), limit: toNeo4jInt(limit) }
    );

    return result.records.map((rec) => {
      const al = (rec.get("al") as { properties: Record<string, unknown> }).properties;
      const admin = (rec.get("admin") as { properties: Record<string, unknown> }).properties;
      return {
        id: String(al.id),
        action: String(al.action),
        targetType: String(al.targetType),
        targetId: String(al.targetId),
        reason: String(al.reason ?? ""),
        metadataJson: String(al.metadataJson ?? "{}"),
        createdAt: toIsoString(al.createdAt) ?? new Date().toISOString(),
        admin: {
          id: String(admin.id),
          username: String(admin.username),
          displayName: String(admin.displayName),
        },
      };
    });
  }
}

export const adminRepository = new AdminRepository();
