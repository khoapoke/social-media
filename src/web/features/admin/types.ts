import type { AccountStatus, ContentStatus, UserRole } from "@/shared/types";

export type RiskLevel = "NORMAL" | "SUSPICIOUS" | "HIGH_RISK";
export type AnomalyFilter = "all" | "flagged" | "high_risk";
export type SimulationScenario = "BRUTE_FORCE" | "FRIEND_SPAM" | "CONTENT_SPAM" | "BURST_INTERACTION";
export type ReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";

export interface AnomalySummary {
  scannedAccounts: number;
  highRiskCount: number;
  suspiciousCount: number;
  normalCount: number;
}

export interface AnomalyItem {
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    role: UserRole;
    status: AccountStatus;
    suspendedUntil: string | null;
  };
  metrics: {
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
  };
  evaluation: {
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
  };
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

export interface AnomalyScanResponse {
  summary: AnomalySummary;
  items: AnomalyItem[];
  scannedAt: string;
}

export interface AdminOverviewResponse {
  counters: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    bannedUsers: number;
    activePosts: number;
    hiddenPosts: number;
    pendingReports: number;
    activityEvents24h: number;
    failedLogins24h: number;
  };
  anomalySummary: AnomalySummary & {
    topFlagged: AnomalyItem[];
  };
  scannedAt: string;
}

export interface AdminUserItem {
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

export interface AdminUserDetail {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  interests: string[];
  role: UserRole;
  status: AccountStatus;
  suspendedUntil: string | null;
  mlAnomalyScore: number | null;
  mlAnomalyFlag: boolean | null;
  mlScoredAt: string | null;
  createdAt: string;
  friendCount: number;
  postCount: number;
  activeSessionCount: number;
  recentAuthEvents: Array<{
    id: string;
    eventType: string;
    ipAddress: string | null;
    isSimulated: boolean;
    createdAt: string;
  }>;
  recentActivityEvents: Array<{
    id: string;
    eventType: string;
    targetId: string | null;
    isSimulated: boolean;
    createdAt: string;
  }>;
  anomalyReviews: Array<{
    id: string;
    verdict: string;
    note: string;
    action: string;
    createdAt: string;
    reviewerUsername: string | null;
  }>;
}

export interface AdminPostItem {
  id: string;
  content: string;
  visibility: string;
  status: ContentStatus;
  likeCount: number;
  commentCount: number;
  pendingReportCount: number;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    status: AccountStatus;
  };
}

export interface AdminReportItem {
  id: string;
  targetType: "USER" | "POST";
  targetId: string;
  reason: string;
  description: string;
  status: ReportStatus;
  resolutionNote: string | null;
  createdAt: string;
  reporter: {
    id: string;
    username: string;
    displayName: string;
  };
  targetPreview:
    | { username: string; displayName: string; status: string }
    | { content: string; status: string }
    | null;
}

export interface AuditLogItem {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  metadataJson: string;
  createdAt: string;
  admin: {
    id: string;
    username: string;
    displayName: string;
  };
}
