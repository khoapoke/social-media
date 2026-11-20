import { describe, expect, it } from "vitest";
import {
  classifyRiskLevel,
  computeBurstRatio,
  evaluateAccountAnomaly,
  type RawAccountBehaviorMetrics,
} from "../../src/api/modules/admin/anomaly.scoring.js";

function baseMetrics(overrides: Partial<RawAccountBehaviorMetrics> = {}): RawAccountBehaviorMetrics {
  return {
    failedLogins1h: 0,
    failedLogins24h: 0,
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
    ...overrides,
  };
}

describe("Anomaly Scoring Engine (Phase 3)", () => {
  it("computes causal burst ratio accurately per Section 2.5 formula", () => {
    // 20 events in last 1h, 20 total in 24h -> prior23h = 0 -> max(0/23, 1) = 1 -> burst = 20
    expect(computeBurstRatio(20, 20)).toBe(20);
    // 10 events in last 1h, 56 total in 24h -> prior23h = 46 -> baseline = 2 -> burst = 5
    expect(computeBurstRatio(10, 56)).toBe(5);
  });

  it("classifies risk thresholds accurately (0.45 SUSPICIOUS, 0.70 HIGH_RISK)", () => {
    expect(classifyRiskLevel(0.2).riskLevel).toBe("NORMAL");
    expect(classifyRiskLevel(0.45).riskLevel).toBe("SUSPICIOUS");
    expect(classifyRiskLevel(0.7).riskLevel).toBe("HIGH_RISK");
  });

  it("scores normal user behavior as NORMAL with no warning reasons", () => {
    const res = evaluateAccountAnomaly(
      baseMetrics({ posts1h: 1, posts24h: 2, comments1h: 2, comments24h: 5, likes1h: 3, likes24h: 10 })
    );
    expect(res.riskLevel).toBe("NORMAL");
    expect(res.finalScore).toBe(0);
    expect(res.reasons).toHaveLength(0);
  });

  it("detects BRUTE_FORCE login attack as HIGH_RISK with Vietnamese explanation", () => {
    const res = evaluateAccountAnomaly(
      baseMetrics({ failedLogins1h: 10, failedLogins24h: 10 })
    );
    expect(res.riskLevel).toBe("HIGH_RISK");
    expect(res.finalScore).toBeGreaterThanOrEqual(0.7);
    expect(res.reasons.some((r) => r.includes("Đăng nhập thất bại liên tiếp 10 lần"))).toBe(true);
  });

  it("detects FRIEND_SPAM targeting many distinct accounts as HIGH_RISK", () => {
    const res = evaluateAccountAnomaly(
      baseMetrics({
        friendRequests1h: 12,
        friendRequests24h: 12,
        distinctFriendTargets1h: 12,
      })
    );
    expect(res.riskLevel).toBe("HIGH_RISK");
    expect(res.reasons.some((r) => r.includes("Gửi lời mời kết bạn ồ ạt"))).toBe(true);
    expect(res.reasons.some((r) => r.includes("tăng đột biến"))).toBe(true);
  });

  it("incorporates PySpark Isolation Forest ML anomaly flag & score cleanly", () => {
    const res = evaluateAccountAnomaly(
      baseMetrics({
        posts1h: 5,
        posts24h: 5,
        mlAnomalyScore: 0.92,
        mlAnomalyFlag: true,
      })
    );
    expect(res.mlAnomalyFlag).toBe(true);
    expect(res.finalScore).toBeGreaterThanOrEqual(0.65);
    expect(res.reasons.some((r) => r.includes("Isolation Forest (PySpark)"))).toBe(true);
  });
});
