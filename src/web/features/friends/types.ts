import type { RelationshipStatus } from "@/shared/types";

export interface FriendSuggestionCandidate {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  mutualFriendCount: number;
  mutualFriendNames: string[];
  sharedInterests: string[];
  adamicAdar: number;
  resourceAllocation: number;
  jaccard: number;
  mlScore: number | null;
  finalScore: number;
  source: "GRAPH_REALTIME" | "HYBRID_ML" | "COLD_START";
  reason: string;
}

export interface RecommendationMeta {
  total: number;
  graphBasedCount: number;
  coldStartCount: number;
  mlEnhancedCount: number;
}

export interface FriendItem {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  mutualFriendCount: number;
  since: string;
}

export interface FriendRequestItem {
  pairKey: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    bio: string;
    avatarUrl: string | null;
  };
  mutualFriendCount: number;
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
