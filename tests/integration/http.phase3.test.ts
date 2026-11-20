import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/api/app.js";
import { signAccessToken } from "../../src/api/config/jwt.js";
import { AdminController } from "../../src/api/modules/admin/admin.controller.js";
import type { AdminRepository } from "../../src/api/modules/admin/admin.repository.js";
import { createAdminRouter } from "../../src/api/modules/admin/admin.routes.js";
import { AdminService } from "../../src/api/modules/admin/admin.service.js";
import type { AuthRepository, SessionRecord, UserAuthRecord } from "../../src/api/modules/auth/auth.repository.js";
import { createAuthenticateMiddleware } from "../../src/api/shared/middleware/authenticate.js";

describe("HTTP Integration - Phase 3 (Admin RBAC, Anomaly Scan, Review, Simulator)", () => {
  const adminId = "00000000-0000-4000-8000-000000000001";
  const normalUserId = "00000000-0000-4000-8000-000000000002";
  const sessionAdmin = "90000000-0000-4000-8000-000000000001";
  const sessionUser = "90000000-0000-4000-8000-000000000002";

  const makeUser = (id: string, role: "USER" | "ADMIN"): UserAuthRecord => ({
    id,
    email: role === "ADMIN" ? "admin@weylume.local" : "minhan@weylume.local",
    username: role === "ADMIN" ? "admin" : "minhan",
    passwordHash: "hash",
    displayName: role === "ADMIN" ? "Admin" : "Minh An",
    bio: "",
    avatarUrl: null,
    interests: [],
    role,
    status: "ACTIVE",
    suspendedUntil: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const makeSession = (id: string): SessionRecord => ({
    id,
    refreshTokenHash: "h",
    userAgent: "vitest",
    ipAddress: "127.0.0.1",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    revokedAt: null,
    createdAt: new Date().toISOString(),
  });

  it("enforces strict RBAC (403 for USER) and allows ADMIN operations", async () => {
    const mockAuthRepo = {
      findActiveSessionWithUser: vi.fn(async (uid: string, sid: string) => {
        if (uid === adminId && sid === sessionAdmin) {
          return { user: makeUser(adminId, "ADMIN"), session: makeSession(sessionAdmin) };
        }
        if (uid === normalUserId && sid === sessionUser) {
          return { user: makeUser(normalUserId, "USER"), session: makeSession(sessionUser) };
        }
        return null;
      }),
    } as unknown as AuthRepository;

    const mockAdminRepo = {
      getSystemCounters: vi.fn().mockResolvedValue({
        totalUsers: 18,
        activeUsers: 18,
        suspendedUsers: 0,
        bannedUsers: 0,
        activePosts: 6,
        hiddenPosts: 0,
        pendingReports: 1,
        activityEvents24h: 25,
        failedLogins24h: 10,
      }),
      scanAccountAnomalies: vi.fn().mockResolvedValue([
        {
          user: {
            id: normalUserId,
            email: "minhan@weylume.local",
            username: "minhan",
            displayName: "Nguyễn Minh An",
            role: "USER",
            status: "ACTIVE",
            suspendedUntil: null,
          },
          metrics: {
            failedLogins1h: 10,
            failedLogins24h: 10,
            friendRequests1h: 0,
            friendRequests24h: 0,
            distinctFriendTargets1h: 0,
            posts1h: 0,
            posts24h: 0,
            comments1h: 0,
            comments24h: 0,
            distinctCommentTargets1h: 0,
            likes1h: 0,
            likes24h: 0,
            pendingReportsCount: 0,
            mlAnomalyScore: null,
            mlAnomalyFlag: null,
          },
          evaluation: {
            realtimeScore: 0.9,
            mlAnomalyScore: null,
            mlAnomalyFlag: null,
            finalScore: 0.9,
            riskLevel: "HIGH_RISK",
            riskLabelVi: "Cảnh báo cao",
            totalEvents1h: 10,
            totalEvents24h: 10,
            burstRatio: 10,
            reasons: ["Đăng nhập thất bại liên tiếp 10 lần trong 1 giờ qua (10 lần/24h)"],
            signals: {
              bruteForce: 0.9,
              friendSpam: 0,
              contentSpam: 0,
              burstActivity: 0,
              communityReports: 0,
            },
          },
          mlScoredAt: null,
          latestReview: null,
        },
      ]),
      createAnomalyReview: vi.fn().mockResolvedValue({ reviewId: "rev-1" }),
      updateUserStatus: vi.fn().mockResolvedValue(true),
      simulateAttackEvents: vi.fn().mockResolvedValue(15),
    } as unknown as AdminRepository;

    const authMw = createAuthenticateMiddleware(mockAuthRepo);
    const app = createApp({
      adminRoutes: createAdminRouter(new AdminController(new AdminService(mockAdminRepo)), authMw),
    });

    const userToken = signAccessToken({
      sub: normalUserId,
      email: "minhan@weylume.local",
      username: "minhan",
      role: "USER",
      sessionId: sessionUser,
    });
    const adminToken = signAccessToken({
      sub: adminId,
      email: "admin@weylume.local",
      username: "admin",
      role: "ADMIN",
      sessionId: sessionAdmin,
    });

    // 1. Regular USER must receive 403 Forbidden on admin routes
    const forbiddenRes = await request(app)
      .get("/api/v1/admin/anomalies")
      .set("Authorization", `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);

    // 2. ADMIN can access overview & anomalies
    const overviewRes = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.anomalySummary.highRiskCount).toBe(1);

    const anomalyRes = await request(app)
      .get("/api/v1/admin/anomalies?filter=flagged")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(anomalyRes.status).toBe(200);
    expect(anomalyRes.body.data.items).toHaveLength(1);
    expect(anomalyRes.body.data.items[0].evaluation.riskLevel).toBe("HIGH_RISK");

    // 3. ADMIN cannot ban themselves (400)
    const selfBanRes = await request(app)
      .patch(`/api/v1/admin/users/${adminId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "BANNED", reason: "Test self ban" });
    expect(selfBanRes.status).toBe(400);

    // 4. ADMIN can review anomaly & suspend target user
    const reviewRes = await request(app)
      .post(`/api/v1/admin/anomalies/${normalUserId}/review`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        verdict: "CONFIRMED_ANOMALY",
        note: "Xác nhận dò mật khẩu liên tiếp",
        action: "SUSPEND_24H",
      });
    expect(reviewRes.status).toBe(201);
    expect(reviewRes.body.data.action).toBe("SUSPEND_24H");

    // 5. ADMIN can run demo simulator in non-production
    const simRes = await request(app)
      .post("/api/v1/admin/simulate-attack")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ userId: normalUserId, scenario: "BRUTE_FORCE", intensity: 15 });
    expect(simRes.status).toBe(201);
    expect(simRes.body.data.injectedEvents).toBe(15);
  });
});
