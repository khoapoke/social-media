import type { AccountStatus, RelationshipStatus, UserRole } from "@/shared/types";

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

export interface UpdateProfileInput {
  displayName: string;
  bio: string;
  interests: string[];
}

export interface SecurityLogItem {
  id: string;
  eventType: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface SecurityLogResponse {
  logs: SecurityLogItem[];
  failedLoginsLast24h: number;
  warning: string | null;
}

export interface SessionItem {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface BlockedUserItem {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  blockedAt: string;
}
