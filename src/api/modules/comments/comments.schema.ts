import { z } from "zod";

export const commentPostIdParamSchema = z.object({
  postId: z.string().uuid("postId không hợp lệ"),
});

export const commentIdParamSchema = z.object({
  commentId: z.string().uuid("commentId không hợp lệ"),
});

export const createCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Nội dung bình luận không được để trống")
    .max(1000, "Bình luận tối đa 1000 ký tự"),
});

export const updateCommentSchema = createCommentSchema;

export const listCommentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
export type ListCommentsQuery = z.infer<typeof listCommentsQuerySchema>;
