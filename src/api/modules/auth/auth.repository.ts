import crypto from "node:crypto";
import {
  runReadQuery,
  runWriteQuery,
  toIsoString,
  withWriteTransaction,
} from "../../config/neo4j.js";
import type { AccountStatus, UserRole } from "../../config/jwt.js";

export type AuthEventType = "REGISTER" | "LOGIN_SUCCESS" | "LOGIN_FAILED" | "LOGOUT";

export interface UserAuthRecord {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  role: UserRole;
  status: AccountStatus;
  suspendedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  refreshTokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreateUserParams {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  displayName: string;
  searchNormalized: string;
  role?: UserRole;
}

export interface CreateSessionParams {
  id: string;
  userId: string;
  refreshTokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: string;
}

export interface LogAuthEventParams {
  userId: string;
  eventType: AuthEventType;
  ipAddress: string | null;
  userAgent: string | null;
}

function mapUserNode(props: Record<string, unknown>): UserAuthRecord {
  return {
    id: String(props.id),
    email: String(props.email),
    username: String(props.username),
    passwordHash: String(props.passwordHash),
    displayName: String(props.displayName),
    bio: typeof props.bio === "string" ? props.bio : "",
    avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
    interests: Array.isArray(props.interests) ? props.interests.map(String) : [],
    role: (props.role as UserRole) ?? "USER",
    status: (props.status as AccountStatus) ?? "ACTIVE",
    suspendedUntil: toIsoString(props.suspendedUntil),
    createdAt: toIsoString(props.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(props.updatedAt) ?? new Date().toISOString(),
  };
}

function mapSessionNode(props: Record<string, unknown>): SessionRecord {
  return {
    id: String(props.id),
    refreshTokenHash: String(props.refreshTokenHash),
    userAgent: typeof props.userAgent === "string" ? props.userAgent : null,
    ipAddress: typeof props.ipAddress === "string" ? props.ipAddress : null,
    expiresAt: toIsoString(props.expiresAt) ?? new Date().toISOString(),
    revokedAt: toIsoString(props.revokedAt),
    createdAt: toIsoString(props.createdAt) ?? new Date().toISOString(),
  };
}

export class AuthRepository {
  async findByEmailOrUsername(emailOrUsername: string): Promise<UserAuthRecord | null> {
    const normalized = emailOrUsername.trim().toLowerCase();
    const result = await runReadQuery(
      `
      MATCH (u:User)
      WHERE toLower(u.email) = $identifier OR toLower(u.username) = $identifier
      RETURN u
      LIMIT 1
      `,
      { identifier: normalized }
    );

    const record = result.records[0];
    if (!record) return null;
    const node = record.get("u") as { properties: Record<string, unknown> };
    return mapUserNode(node.properties);
  }

  async existsByEmailOrUsername(
    email: string,
    username: string
  ): Promise<{ emailTaken: boolean; usernameTaken: boolean }> {
    const result = await runReadQuery(
      `
      OPTIONAL MATCH (uEmail:User) WHERE toLower(uEmail.email) = toLower($email)
      OPTIONAL MATCH (uName:User) WHERE toLower(uName.username) = toLower($username)
      RETURN uEmail IS NOT NULL AS emailTaken, uName IS NOT NULL AS usernameTaken
      `,
      { email, username }
    );

    const record = result.records[0];
    return {
      emailTaken: Boolean(record?.get("emailTaken")),
      usernameTaken: Boolean(record?.get("usernameTaken")),
    };
  }

  async findById(userId: string): Promise<UserAuthRecord | null> {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $userId })
      RETURN u
      LIMIT 1
      `,
      { userId }
    );

    const record = result.records[0];
    if (!record) return null;
    const node = record.get("u") as { properties: Record<string, unknown> };
    return mapUserNode(node.properties);
  }

  async createUserWithEvent(
    params: CreateUserParams,
    meta: { ipAddress: string | null; userAgent: string | null }
  ): Promise<UserAuthRecord> {
    return withWriteTransaction(async (tx) => {
      const eventId = crypto.randomUUID();
      const result = await tx.run(
        `
        CREATE (u:User {
          id: $id,
          email: toLower($email),
          username: $username,
          passwordHash: $passwordHash,
          displayName: $displayName,
          searchNormalized: $searchNormalized,
          bio: "",
          avatarUrl: null,
          interests: [],
          role: $role,
          status: "ACTIVE",
          suspendedUntil: null,
          mlAnomalyScore: null,
          mlAnomalyFlag: null,
          mlScoredAt: null,
          createdAt: datetime(),
          updatedAt: datetime()
        })
        CREATE (e:AuthEvent {
          id: $eventId,
          eventType: "REGISTER",
          ipAddress: $ipAddress,
          userAgent: $userAgent,
          createdAt: datetime()
        })
        CREATE (u)-[:LOGGED_AUTH]->(e)
        RETURN u
        `,
        {
          id: params.id,
          email: params.email,
          username: params.username,
          passwordHash: params.passwordHash,
          displayName: params.displayName,
          searchNormalized: params.searchNormalized,
          role: params.role ?? "USER",
          eventId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        }
      );

      const node = result.records[0]?.get("u") as { properties: Record<string, unknown> };
      return mapUserNode(node.properties);
    });
  }

  async createSession(params: CreateSessionParams): Promise<SessionRecord> {
    const result = await runWriteQuery(
      `
      MATCH (u:User { id: $userId })
      CREATE (s:Session {
        id: $id,
        refreshTokenHash: $refreshTokenHash,
        userAgent: $userAgent,
        ipAddress: $ipAddress,
        expiresAt: datetime($expiresAt),
        revokedAt: null,
        createdAt: datetime()
      })
      CREATE (u)-[:HAS_SESSION]->(s)
      RETURN s
      `,
      {
        id: params.id,
        userId: params.userId,
        refreshTokenHash: params.refreshTokenHash,
        userAgent: params.userAgent,
        ipAddress: params.ipAddress,
        expiresAt: params.expiresAt,
      }
    );

    const node = result.records[0]?.get("s") as { properties: Record<string, unknown> };
    return mapSessionNode(node.properties);
  }

  async findActiveSessionWithUser(
    userId: string,
    sessionId: string
  ): Promise<{ user: UserAuthRecord; session: SessionRecord } | null> {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $userId })-[:HAS_SESSION]->(s:Session { id: $sessionId })
      WHERE s.revokedAt IS NULL AND s.expiresAt > datetime()
      RETURN u, s
      LIMIT 1
      `,
      { userId, sessionId }
    );

    const record = result.records[0];
    if (!record) return null;

    const uNode = record.get("u") as { properties: Record<string, unknown> };
    const sNode = record.get("s") as { properties: Record<string, unknown> };
    return {
      user: mapUserNode(uNode.properties),
      session: mapSessionNode(sNode.properties),
    };
  }

  async rotateSessionToken(
    sessionId: string,
    newRefreshTokenHash: string,
    newExpiresAt: string
  ): Promise<void> {
    await runWriteQuery(
      `
      MATCH (s:Session { id: $sessionId })
      SET s.refreshTokenHash = $newRefreshTokenHash,
          s.expiresAt = datetime($newExpiresAt)
      `,
      { sessionId, newRefreshTokenHash, newExpiresAt }
    );
  }

  async revokeSession(userId: string, sessionId: string): Promise<boolean> {
    const result = await runWriteQuery(
      `
      MATCH (u:User { id: $userId })-[:HAS_SESSION]->(s:Session { id: $sessionId })
      WHERE s.revokedAt IS NULL
      SET s.revokedAt = datetime()
      RETURN count(s) AS revokedCount
      `,
      { userId, sessionId }
    );

    const count = result.records[0]?.get("revokedCount") as { toNumber?: () => number } | number;
    const num = typeof count === "number" ? count : (count?.toNumber?.() ?? 0);
    return num > 0;
  }

  async revokeAllSessions(userId: string, exceptSessionId?: string): Promise<number> {
    const result = await runWriteQuery(
      `
      MATCH (u:User { id: $userId })-[:HAS_SESSION]->(s:Session)
      WHERE s.revokedAt IS NULL AND ($exceptSessionId IS NULL OR s.id <> $exceptSessionId)
      SET s.revokedAt = datetime()
      RETURN count(s) AS revokedCount
      `,
      { userId, exceptSessionId: exceptSessionId ?? null }
    );

    const count = result.records[0]?.get("revokedCount") as { toNumber?: () => number } | number;
    return typeof count === "number" ? count : (count?.toNumber?.() ?? 0);
  }

  async listActiveSessions(userId: string): Promise<SessionRecord[]> {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $userId })-[:HAS_SESSION]->(s:Session)
      WHERE s.revokedAt IS NULL AND s.expiresAt > datetime()
      RETURN s
      ORDER BY s.createdAt DESC
      `,
      { userId }
    );

    return result.records.map((record) => {
      const node = record.get("s") as { properties: Record<string, unknown> };
      return mapSessionNode(node.properties);
    });
  }

  async updatePassword(userId: string, newPasswordHash: string): Promise<void> {
    await runWriteQuery(
      `
      MATCH (u:User { id: $userId })
      SET u.passwordHash = $newPasswordHash,
          u.updatedAt = datetime()
      `,
      { userId, newPasswordHash }
    );
  }

  async logAuthEvent(params: LogAuthEventParams): Promise<void> {
    await runWriteQuery(
      `
      MATCH (u:User { id: $userId })
      CREATE (e:AuthEvent {
        id: $eventId,
        eventType: $eventType,
        ipAddress: $ipAddress,
        userAgent: $userAgent,
        createdAt: datetime()
      })
      CREATE (u)-[:LOGGED_AUTH]->(e)
      `,
      {
        userId: params.userId,
        eventId: crypto.randomUUID(),
        eventType: params.eventType,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      }
    );
  }
}

export const authRepository = new AuthRepository();
