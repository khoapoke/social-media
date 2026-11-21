/** Kiểu dữ liệu dùng chung giữa nhiều feature (khớp với hợp đồng API của src/api) */

export type UserRole = "USER" | "ADMIN";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "BANNED";
export type ContentStatus = "ACTIVE" | "HIDDEN" | "DELETED";

export type RelationshipStatus =
  | "SELF"
  | "FRIENDS"
  | "PENDING_SENT"
  | "PENDING_RECEIVED"
  | "BLOCKED_BY_ME"
  | "NONE";

/** Thông tin rút gọn của 1 người dùng (tác giả bài viết, bình luận...) */
export interface UserSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}
