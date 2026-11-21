import { http } from "@/shared/api";
import type { CommentItem, CreatePostInput, CreateReportInput, PostItem } from "./types";

/** Hợp đồng API: be_docs/api/03-posts-comments-likes.md & 04-notifications-and-reports.md */
export const feedApi = {
  getFeed: (params: { scope: "all" | "friends"; hashtag?: string; limit?: number }) =>
    http.get<PostItem[]>("/posts/feed", {
      query: { scope: params.scope, hashtag: params.hashtag || undefined, limit: params.limit ?? 25 },
    }),

  listByUser: (userId: string, limit = 25) =>
    http.get<PostItem[]>(`/posts/user/${userId}`, { query: { limit } }),

  createPost: (input: CreatePostInput) => http.post<PostItem>("/posts", input),

  deletePost: (postId: string) => http.delete(`/posts/${postId}`),

  likePost: (postId: string) => http.post<{ liked: boolean; likeCount: number }>(`/likes/posts/${postId}`),

  unlikePost: (postId: string) => http.delete<{ liked: boolean; likeCount: number }>(`/likes/posts/${postId}`),

  listComments: (postId: string) => http.get<CommentItem[]>(`/comments/post/${postId}`),

  addComment: (postId: string, content: string) => http.post<CommentItem>(`/comments/post/${postId}`, { content }),

  deleteComment: (commentId: string) => http.delete(`/comments/${commentId}`),

  reportContent: (input: CreateReportInput) => http.post("/reports", input),
};
