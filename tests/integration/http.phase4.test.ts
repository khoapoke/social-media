import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/api/app.js";
import { signAccessToken } from "../../src/api/config/jwt.js";
import type { AuthRepository, SessionRecord, UserAuthRecord } from "../../src/api/modules/auth/auth.repository.js";
import { ResearchController } from "../../src/api/modules/research/research.controller.js";
import { createResearchRouter } from "../../src/api/modules/research/research.routes.js";
import { ResearchService } from "../../src/api/modules/research/research.service.js";
import { createAuthenticateMiddleware } from "../../src/api/shared/middleware/authenticate.js";

describe("HTTP Integration - Phase 4 (Research & PySpark Bundle API)", () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "weylume-research-"));
    const sampleBundle = {
      generated_at: "2026-11-20T07:00:00Z",
      seed: 42,
      engine: "Apache Spark (PySpark)",
      medallion_etl: { gold: { node_count: 48, edge_count: 126 } },
      link_prediction: {
        model: "LogisticRegression (L2)",
        selected_c: 1.0,
        feature_names: ["common_neighbors"],
        feature_weights: { common_neighbors: 1.2 },
        split_summary: { total_nodes: 48 },
        test_metrics: {
          baseline_common_neighbors: { roc_auc: 0.7 },
          logistic_regression: { roc_auc: 0.85 },
        },
        serving: {
          top_k: 10,
          total_recommendations: 480,
          coverage_ratio: 1.0,
          recommendations_by_node: {
            "0": [{ candidate_node: 5, score: 0.91, rank: 1 }],
          },
        },
      },
      anomaly_detection: {
        model: "IsolationForest (n_estimators=200)",
        feature_names: ["login_failed_1h"],
        selected_threshold: 0.14,
        total_events_processed: 1600,
        split_summary: { test_actors: 64 },
        validation_metrics: { f1_score: 0.98 },
        test_metrics: { f1_score: 0.97, precision: 0.96, recall: 0.98, fpr: 0.03 },
        scenario_breakdown: { BRUTE_FORCE: { total: 10, flagged: 10 } },
        test_predictions: [
          { actor_id: "actor_0100", scenario: "BRUTE_FORCE", predicted_anomaly: true, anomaly_score: 0.95 },
          { actor_id: "actor_0101", scenario: "NORMAL", predicted_anomaly: false, anomaly_score: 0.12 },
        ],
      },
    };
    await fs.writeFile(
      path.join(tmpDir, "research-bundle.json"),
      JSON.stringify(sampleBundle),
      "utf-8"
    );
  });

  afterAll(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("serves summary & node predictions to users and restricts anomaly table to ADMIN", async () => {
    const adminId = "00000000-0000-4000-8000-000000000001";
    const userId = "00000000-0000-4000-8000-000000000002";
    const sessAdmin = "80000000-0000-4000-8000-000000000001";
    const sessUser = "80000000-0000-4000-8000-000000000002";

    const mkUser = (id: string, role: "USER" | "ADMIN"): UserAuthRecord => ({
      id,
      email: `${role.toLowerCase()}@weylume.local`,
      username: role.toLowerCase(),
      passwordHash: "h",
      displayName: role,
      bio: "",
      avatarUrl: null,
      interests: [],
      role,
      status: "ACTIVE",
      suspendedUntil: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const mkSess = (id: string): SessionRecord => ({
      id,
      refreshTokenHash: "r",
      userAgent: "vitest",
      ipAddress: "127.0.0.1",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      createdAt: new Date().toISOString(),
    });

    const authMw = createAuthenticateMiddleware({
      findActiveSessionWithUser: vi.fn(async (uid: string, sid: string) => {
        if (uid === adminId && sid === sessAdmin) {
          return { user: mkUser(adminId, "ADMIN"), session: mkSess(sessAdmin) };
        }
        if (uid === userId && sid === sessUser) {
          return { user: mkUser(userId, "USER"), session: mkSess(sessUser) };
        }
        return null;
      }),
    } as unknown as AuthRepository);

    const researchService = new ResearchService(tmpDir);
    const app = createApp({
      researchRoutes: createResearchRouter(new ResearchController(researchService), authMw),
    });

    const userToken = signAccessToken({
      sub: userId,
      email: "user@weylume.local",
      username: "user",
      role: "USER",
      sessionId: sessUser,
    });
    const adminToken = signAccessToken({
      sub: adminId,
      email: "admin@weylume.local",
      username: "admin",
      role: "ADMIN",
      sessionId: sessAdmin,
    });

    const sumRes = await request(app)
      .get("/api/v1/research/summary")
      .set("Authorization", `Bearer ${userToken}`);
    expect(sumRes.status).toBe(200);
    expect(sumRes.body.data.linkPrediction.testMetrics.logistic_regression.roc_auc).toBe(0.85);

    const nodeRes = await request(app)
      .get("/api/v1/research/link-prediction/node/0")
      .set("Authorization", `Bearer ${userToken}`);
    expect(nodeRes.status).toBe(200);
    expect(nodeRes.body.data.recommendations[0].candidate_node).toBe(5);

    const forbiddenRes = await request(app)
      .get("/api/v1/research/anomalies")
      .set("Authorization", `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);

    const adminAlertsRes = await request(app)
      .get("/api/v1/research/anomalies?onlyFlagged=true")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminAlertsRes.status).toBe(200);
    expect(adminAlertsRes.body.data.items).toHaveLength(1);
    expect(adminAlertsRes.body.data.items[0].actor_id).toBe("actor_0100");
  });
});
