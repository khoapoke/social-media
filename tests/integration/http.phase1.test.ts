import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/api/app.js";
import { signAccessToken } from "../../src/api/config/jwt.js";
import { AuthController } from "../../src/api/modules/auth/auth.controller.js";
import type { AuthRepository, SessionRecord, UserAuthRecord } from "../../src/api/modules/auth/auth.repository.js";
import { createAuthRouter } from "../../src/api/modules/auth/auth.routes.js";
import { AuthService } from "../../src/api/modules/auth/auth.service.js";
import { UsersController } from "../../src/api/modules/users/users.controller.js";
import type { UsersRepository } from "../../src/api/modules/users/users.repository.js";
import { createUsersRouter } from "../../src/api/modules/users/users.routes.js";
import { UsersService } from "../../src/api/modules/users/users.service.js";
import { createAuthenticateMiddleware } from "../../src/api/shared/middleware/authenticate.js";
import { hashPassword } from "../../src/api/shared/utils/password.js";

describe("HTTP Integration - Phase 1 (Health, Auth, Users)", () => {
  it("returns 200 on GET /health when Neo4j check succeeds", async () => {
    const app = createApp({
      checkNeo4j: vi.fn().mockResolvedValue(undefined),
    });

    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe("neo4j:connected");

    const specRes = await request(app).get("/api-docs.json");
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe("3.0.3");
    expect(specRes.body.paths["/api/v1/auth/login"]).toBeDefined();

    const uiRes = await request(app).get("/api-docs/");
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toContain("Swagger UI");
  });

  it("handles register -> authenticated /me -> Vietnamese user search -> profile update", async () => {
    const usersStore = new Map<string, UserAuthRecord>();
    const sessionsStore = new Map<string, SessionRecord & { userId: string }>();

    const mockAuthRepo = {
      existsByEmailOrUsername: vi.fn(async (email: string, username: string) => ({
        emailTaken: Array.from(usersStore.values()).some((u) => u.email === email.toLowerCase()),
        usernameTaken: Array.from(usersStore.values()).some((u) => u.username === username),
      })),
      createUserWithEvent: vi.fn(async (params) => {
        const record: UserAuthRecord = {
          id: params.id,
          email: params.email,
          username: params.username,
          passwordHash: params.passwordHash,
          displayName: params.displayName,
          bio: "",
          avatarUrl: null,
          interests: [],
          role: params.role ?? "USER",
          status: "ACTIVE",
          suspendedUntil: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        usersStore.set(record.id, record);
        return record;
      }),
      createSession: vi.fn(async (params) => {
        const session = {
          id: params.id,
          userId: params.userId,
          refreshTokenHash: params.refreshTokenHash,
          userAgent: params.userAgent,
          ipAddress: params.ipAddress,
          expiresAt: params.expiresAt,
          revokedAt: null,
          createdAt: new Date().toISOString(),
        };
        sessionsStore.set(session.id, session);
        return session;
      }),
      findActiveSessionWithUser: vi.fn(async (userId: string, sessionId: string) => {
        const session = sessionsStore.get(sessionId);
        const user = usersStore.get(userId);
        if (!session || !user || session.userId !== userId || session.revokedAt) return null;
        return { user, session };
      }),
      findById: vi.fn(async (userId: string) => usersStore.get(userId) ?? null),
      findByEmailOrUsername: vi.fn(),
      rotateSessionToken: vi.fn(),
      revokeSession: vi.fn(),
      revokeAllSessions: vi.fn(),
      listActiveSessions: vi.fn(async (userId: string) =>
        Array.from(sessionsStore.values()).filter((s) => s.userId === userId && !s.revokedAt)
      ),
      updatePassword: vi.fn(),
      logAuthEvent: vi.fn(),
    } as unknown as AuthRepository;

    const mockUsersRepo = {
      findBasicById: vi.fn(async (userId: string) => {
        const u = usersStore.get(userId);
        return u ? { id: u.id, username: u.username, displayName: u.displayName, status: u.status } : null;
      }),
      searchUsers: vi.fn(async (_viewerId: string, q: string) => [
        {
          id: "00000000-0000-4000-8000-000000000002",
          username: "minhan",
          displayName: "Nguyễn Minh An",
          bio: `matched:${q}`,
          avatarUrl: null,
          interests: ["neo4j"],
          mutualFriendCount: 2,
          relationshipStatus: "NONE",
        },
      ]),
      updateProfile: vi.fn(async (params) => {
        const u = usersStore.get(params.userId)!;
        if (params.displayName) u.displayName = params.displayName;
        if (params.bio !== undefined) u.bio = params.bio;
        if (params.interests) u.interests = params.interests;
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          bio: u.bio,
          avatarUrl: u.avatarUrl,
          interests: u.interests,
          role: u.role,
          status: u.status,
          friendCount: 0,
          postCount: 0,
          mutualFriendCount: 0,
          relationshipStatus: "SELF",
          createdAt: u.createdAt,
        };
      }),
      getProfileById: vi.fn(),
      blockUser: vi.fn(),
      unblockUser: vi.fn(),
      listBlockedUsers: vi.fn(),
      getSecurityLogs: vi.fn(async () => ({ logs: [], failedLoginsLast24h: 6 })),
    } as unknown as UsersRepository;

    const authMw = createAuthenticateMiddleware(mockAuthRepo);
    const authService = new AuthService(mockAuthRepo);
    const usersService = new UsersService(mockUsersRepo);

    const app = createApp({
      authRoutes: createAuthRouter(new AuthController(authService), authMw),
      usersRoutes: createUsersRouter(new UsersController(usersService), authMw),
      checkNeo4j: vi.fn().mockResolvedValue(undefined),
    });

    // 1. Register
    const regRes = await request(app).post("/api/v1/auth/register").send({
      email: "tester@weylume.local",
      username: "tester_01",
      password: "Password@123",
      displayName: "Nguyễn Văn Thử",
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.accessToken).toBeTruthy();
    const token = regRes.body.data.accessToken as string;

    // 2. GET /auth/me with Bearer token
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.username).toBe("tester_01");

    // 3. Search users with Vietnamese accents
    const searchRes = await request(app)
      .get("/api/v1/users?q=Nguyễn%20Minh")
      .set("Authorization", `Bearer ${token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data[0].bio).toBe("matched:nguyen minh");

    // 4. Update profile
    const patchRes = await request(app)
      .patch("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ bio: "Đang làm đồ án Big Data", interests: ["Neo4j", "PySpark", "neo4j"] });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.interests).toEqual(["neo4j", "pyspark"]);

    // 5. Security logs warning when failedLoginsLast24h >= 5
    const secRes = await request(app)
      .get("/api/v1/users/me/security-logs")
      .set("Authorization", `Bearer ${token}`);
    expect(secRes.status).toBe(200);
    expect(secRes.body.data.failedLoginsLast24h).toBe(6);
    expect(secRes.body.data.warning).toContain("6 lần đăng nhập thất bại");

    // 6. Rejects unauthenticated request
    const unauthRes = await request(app).get("/api/v1/users/me/blocked");
    expect(unauthRes.status).toBe(401);

    // 7. Rejects invalid token signature/session
    const fakeToken = signAccessToken({
      sub: "non-existent",
      email: "x@y.z",
      username: "x",
      role: "USER",
      sessionId: "00000000-0000-4000-8000-000000000777",
    });
    const fakeRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${fakeToken}`);
    expect(fakeRes.status).toBe(401);

    // Ensure argon2 hash was stored
    const saved = Array.from(usersStore.values())[0];
    expect(saved?.passwordHash).toContain("$argon2id$");
    expect(await hashPassword("check")).toContain("$argon2id$");
  });
});
