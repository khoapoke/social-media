import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import {
  friendshipsController,
  type FriendshipsController,
} from "./friendships.controller.js";
import {
  friendIdParamSchema,
  listFriendsQuerySchema,
  requesterIdParamSchema,
  targetUserIdParamSchema,
} from "./friendships.schema.js";

export function createFriendshipsRouter(
  controller: FriendshipsController = friendshipsController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get(
    "/",
    validate({ query: listFriendsQuerySchema }),
    asyncHandler(controller.listFriends)
  );
  router.get("/requests/incoming", asyncHandler(controller.listIncoming));
  router.get("/requests/outgoing", asyncHandler(controller.listOutgoing));

  router.post(
    "/requests/:targetUserId",
    validate({ params: targetUserIdParamSchema }),
    asyncHandler(controller.sendRequest)
  );
  router.post(
    "/requests/:requesterId/accept",
    validate({ params: requesterIdParamSchema }),
    asyncHandler(controller.acceptRequest)
  );
  router.post(
    "/requests/:requesterId/reject",
    validate({ params: requesterIdParamSchema }),
    asyncHandler(controller.rejectRequest)
  );
  router.delete(
    "/requests/:targetUserId",
    validate({ params: targetUserIdParamSchema }),
    asyncHandler(controller.cancelRequest)
  );
  router.delete(
    "/:friendId",
    validate({ params: friendIdParamSchema }),
    asyncHandler(controller.unfriend)
  );

  return router;
}

export const friendshipsRouter = createFriendshipsRouter();
