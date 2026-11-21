import type { ContentStatus, UserSummary } from "@/shared/types";

export type PostVisibility = "PUBLIC" | "FRIENDS_ONLY";
export type ReportReason = "SPAM" | "HARASSMENT" | "FAKE_ACCOUNT" | "INAPPROPRIATE" | "OTHER";

export interface PostItem {
  id: string;
  content: string;
  mediaUrls: string[];
  visibility: PostVisibility;
  status: ContentStatus;
  hashtags: string[];
  likeCount: number;
  commentCount: number;
  isLikedByMe: boolean;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
}

export interface CommentItem {
  id: string;
  postId: string;
  content: string;
  likeCount: number;
  isLikedByMe: boolean;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
}

export interface CreatePostInput {
  content: string;
  visibility: PostVisibility;
}

export interface CreateReportInput {
  targetType: "POST" | "USER";
  targetId: string;
  reason: ReportReason;
  description?: string;
}
