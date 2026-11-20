import { z } from "zod";

export const friendSuggestionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).optional().default(10),
});

export const dismissTargetParamSchema = z.object({
  targetUserId: z.string().uuid("targetUserId không hợp lệ"),
});

export type FriendSuggestionsQuery = z.infer<typeof friendSuggestionsQuerySchema>;
