import { z } from "zod";

export const targetUserIdParamSchema = z.object({
  targetUserId: z.string().uuid("targetUserId không hợp lệ"),
});

export const requesterIdParamSchema = z.object({
  requesterId: z.string().uuid("requesterId không hợp lệ"),
});

export const friendIdParamSchema = z.object({
  friendId: z.string().uuid("friendId không hợp lệ"),
});

export const listFriendsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type ListFriendsQuery = z.infer<typeof listFriendsQuerySchema>;
