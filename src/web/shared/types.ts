export type UserRole = "USER" | "ADMIN";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "BANNED";
export type RelationshipStatus =
  | "SELF"
  | "FRIENDS"
  | "PENDING_SENT"
  | "PENDING_RECEIVED"
  | "BLOCKED_BY_ME"
  | "NONE";

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
}

export interface PostItem {
  id: string;
  content: string;
  mediaUrls: string[];
  visibility: "PUBLIC" | "FRIENDS_ONLY";
  status: "ACTIVE" | "HIDDEN" | "DELETED";
  hashtags: string[];
  likeCount: number;
  commentCount: number;
  isLikedByMe: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export interface CommentItem {
  id: string;
  postId: string;
  content: string;
  likeCount: number;
  isLikedByMe: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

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
