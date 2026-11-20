import { z } from "zod";

export const postVisibilitySchema = z.enum(["PUBLIC", "FRIENDS_ONLY"]);

export const createPostSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Nội dung bài viết không được để trống")
    .max(3000, "Nội dung bài viết tối đa 3000 ký tự"),
  visibility: postVisibilitySchema.optional().default("PUBLIC"),
  mediaUrls: z.array(z.string().trim().url("URL media không hợp lệ")).max(6).optional().default([]),
  hashtags: z.array(z.string().trim().min(1).max(32)).max(10).optional().default([]),
});

export const updatePostSchema = z
  .object({
    content: z.string().trim().min(1).max(3000).optional(),
    visibility: postVisibilitySchema.optional(),
    mediaUrls: z.array(z.string().trim().url()).max(6).optional(),
    hashtags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Cần ít nhất một trường để cập nhật bài viết",
  });

export const postIdParamSchema = z.object({
  postId: z.string().uuid("postId không hợp lệ"),
});

export const postAuthorIdParamSchema = z.object({
  userId: z.string().uuid("userId không hợp lệ"),
});

export const feedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
  hashtag: z.string().trim().max(32).optional(),
  scope: z.enum(["all", "friends"]).optional().default("all"),
});

export type PostVisibility = z.infer<typeof postVisibilitySchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type FeedQuery = z.infer<typeof feedQuerySchema>;
