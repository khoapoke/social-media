export type RiskLevel = "NORMAL" | "SUSPICIOUS" | "HIGH_RISK";

export interface RawAccountBehaviorMetrics {
  failedLogins1h: number;
  failedLogins24h: number;
  friendRequests1h: number;
  friendRequests24h: number;
  distinctFriendTargets1h: number;
  posts1h: number;
  posts24h: number;
  comments1h: number;
  comments24h: number;
  distinctCommentTargets1h: number;
  likes1h: number;
  likes24h: number;
  pendingReportsCount: number;
  mlAnomalyScore: number | null;
  mlAnomalyFlag: boolean | null;
}

export interface AnomalyScoreEvaluation {
  realtimeScore: number;
  mlAnomalyScore: number | null;
  mlAnomalyFlag: boolean | null;
  finalScore: number;
  riskLevel: RiskLevel;
  riskLabelVi: string;
  totalEvents1h: number;
  totalEvents24h: number;
  burstRatio: number;
  reasons: string[];
  signals: {
    bruteForce: number;
    friendSpam: number;
    contentSpam: number;
    burstActivity: number;
    communityReports: number;
  };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return Number(value.toFixed(4));
}

/**
 * Tính tỷ số bùng phát nhân quả theo công thức Mục 2.5 báo cáo:
 * R_burst(a, t) = N_[t-1h, t) / max((N_[t-24h, t) - N_[t-1h, t)) / 23, 1)
 */
export function computeBurstRatio(events1h: number, events24h: number): number {
  const prior23h = Math.max(events24h - events1h, 0);
  const baselinePerHour = Math.max(prior23h / 23, 1);
  return Number((events1h / baselinePerHour).toFixed(2));
}

export function classifyRiskLevel(score: number): { riskLevel: RiskLevel; riskLabelVi: string } {
  if (score >= 0.7) {
    return { riskLevel: "HIGH_RISK", riskLabelVi: "Cảnh báo cao" };
  }
  if (score >= 0.45) {
    return { riskLevel: "SUSPICIOUS", riskLabelVi: "Nghi ngờ" };
  }
  return { riskLevel: "NORMAL", riskLabelVi: "Bình thường" };
}

/**
 * Chấm điểm bất thường thời gian thực trong khoảng [0.00, 1.00]
 * kết hợp giải thích tiếng Việt tường minh cho từng tín hiệu vượt ngưỡng.
 */
export function evaluateAccountAnomaly(
  metrics: RawAccountBehaviorMetrics
): AnomalyScoreEvaluation {
  const totalEvents1h =
    metrics.failedLogins1h +
    metrics.friendRequests1h +
    metrics.posts1h +
    metrics.comments1h +
    metrics.likes1h;

  const totalEvents24h =
    metrics.failedLogins24h +
    metrics.friendRequests24h +
    metrics.posts24h +
    metrics.comments24h +
    metrics.likes24h;

  const burstRatio = computeBurstRatio(totalEvents1h, totalEvents24h);
  const reasons: string[] = [];

  // 1. Tín hiệu dò mật khẩu (Brute-force)
  let bruteForce = 0;
  if (metrics.failedLogins1h >= 5) {
    bruteForce = clamp01(0.5 + (metrics.failedLogins1h - 5) * 0.08);
    reasons.push(
      `Đăng nhập thất bại liên tiếp ${metrics.failedLogins1h} lần trong 1 giờ qua (${metrics.failedLogins24h} lần/24h)`
    );
  } else if (metrics.failedLogins24h >= 12) {
    bruteForce = clamp01(0.45 + (metrics.failedLogins24h - 12) * 0.04);
    reasons.push(`Số lần đăng nhập thất bại cao bất thường (${metrics.failedLogins24h} lần trong 24 giờ)`);
  }

  // 2. Tín hiệu spam lời mời kết bạn
  let friendSpam = 0;
  if (metrics.friendRequests1h >= 8) {
    const targetBoost = metrics.distinctFriendTargets1h >= 8 ? 0.15 : 0;
    friendSpam = clamp01(0.5 + (metrics.friendRequests1h - 8) * 0.06 + targetBoost);
    reasons.push(
      `Gửi lời mời kết bạn ồ ạt (${metrics.friendRequests1h} lời mời tới ${metrics.distinctFriendTargets1h} tài khoản khác nhau trong 1 giờ)`
    );
  } else if (metrics.friendRequests24h >= 25) {
    friendSpam = clamp01(0.45 + (metrics.friendRequests24h - 25) * 0.02);
    reasons.push(`Tần suất gửi lời mời kết bạn trong 24 giờ rất cao (${metrics.friendRequests24h} lời mời)`);
  }

  // 3. Tín hiệu spam nội dung (Bài viết + Bình luận)
  let contentSpam = 0;
  if (metrics.posts1h >= 5) {
    contentSpam = Math.max(contentSpam, clamp01(0.5 + (metrics.posts1h - 5) * 0.08));
    reasons.push(`Tốc độ đăng bài bất thường (${metrics.posts1h} bài viết trong 1 giờ qua)`);
  }
  if (metrics.comments1h >= 10) {
    const commentScore = clamp01(0.48 + (metrics.comments1h - 10) * 0.05);
    contentSpam = Math.max(contentSpam, commentScore);
    reasons.push(
      `Bình luận dày đặc bất thường (${metrics.comments1h} bình luận trên ${metrics.distinctCommentTargets1h} bài viết trong 1 giờ)`
    );
  }

  // 4. Tín hiệu đột biến cường độ hoạt động (Burst Ratio)
  let burstActivity = 0;
  if (totalEvents1h >= 12 && burstRatio >= 4.0) {
    burstActivity = clamp01(0.45 + (burstRatio - 4.0) * 0.05);
    reasons.push(
      `Cường độ tương tác tăng đột biến gấp ${burstRatio.toFixed(1)} lần so với mức trung bình 23 giờ trước (${totalEvents1h} sự kiện/1h)`
    );
  }

  // 5. Tín hiệu báo cáo vi phạm từ cộng đồng
  let communityReports = 0;
  if (metrics.pendingReportsCount >= 2) {
    communityReports = clamp01(0.35 + (metrics.pendingReportsCount - 2) * 0.15);
    reasons.push(
      `Đang có ${metrics.pendingReportsCount} báo cáo vi phạm chờ xử lý từ người dùng khác`
    );
  }

  // Tổng hợp điểm thời gian thực: ưu tiên tín hiệu mạnh nhất + cộng hưởng khi nhiều tín hiệu cùng xuất hiện
  const componentScores = [
    bruteForce,
    friendSpam,
    contentSpam,
    burstActivity,
    communityReports,
  ].sort((a, b) => b - a);

  const primary = componentScores[0] ?? 0;
  const secondary = componentScores[1] ?? 0;
  const tertiary = componentScores[2] ?? 0;
  const realtimeScore = clamp01(primary + secondary * 0.25 + tertiary * 0.1);

  // Kết hợp điểm mô hình Isolation Forest (PySpark) nếu đã đồng bộ
  let finalScore = realtimeScore;
  if (metrics.mlAnomalyScore !== null && Number.isFinite(metrics.mlAnomalyScore)) {
    const normalizedMl = clamp01(metrics.mlAnomalyScore);
    if (metrics.mlAnomalyFlag) {
      reasons.push(
        `Mô hình Isolation Forest (PySpark) gắn cờ bất thường (điểm ML: ${normalizedMl.toFixed(2)})`
      );
    }
    // Lấy giá trị lớn hơn giữa realtime và điểm lai để không bỏ sót tấn công mới xảy ra sau lần batch gần nhất
    const blended = clamp01(realtimeScore * 0.6 + normalizedMl * 0.4);
    finalScore = Math.max(realtimeScore, blended);
  }

  const { riskLevel, riskLabelVi } = classifyRiskLevel(finalScore);

  return {
    realtimeScore,
    mlAnomalyScore: metrics.mlAnomalyScore,
    mlAnomalyFlag: metrics.mlAnomalyFlag,
    finalScore,
    riskLevel,
    riskLabelVi,
    totalEvents1h,
    totalEvents24h,
    burstRatio,
    reasons,
    signals: {
      bruteForce,
      friendSpam,
      contentSpam,
      burstActivity,
      communityReports,
    },
  };
}
