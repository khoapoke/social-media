import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import {
  recommendationsController,
  type RecommendationsController,
} from "./recommendations.controller.js";
import {
  dismissTargetParamSchema,
  friendSuggestionsQuerySchema,
} from "./recommendations.schema.js";

export function createRecommendationsRouter(
  controller: RecommendationsController = recommendationsController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get(
    "/friends",
    validate({ query: friendSuggestionsQuerySchema }),
    asyncHandler(controller.getFriendSuggestions)
  );

  router.post(
    "/friends/:targetUserId/dismiss",
    validate({ params: dismissTargetParamSchema }),
    asyncHandler(controller.dismiss)
  );

  router.delete(
    "/friends/:targetUserId/dismiss",
    validate({ params: dismissTargetParamSchema }),
    asyncHandler(controller.undoDismiss)
  );

  return router;
}

export const recommendationsRouter = createRecommendationsRouter();
