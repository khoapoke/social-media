import { z } from "zod";

export const likePostParamSchema = z.object({
  postId: z.string().uuid("postId không hợp lệ"),
});

export const likeCommentParamSchema = z.object({
  commentId: z.string().uuid("commentId không hợp lệ"),
});
