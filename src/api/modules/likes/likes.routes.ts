import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { likesController, type LikesController } from "./likes.controller.js";
import { likeCommentParamSchema, likePostParamSchema } from "./likes.schema.js";

export function createLikesRouter(
  controller: LikesController = likesController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.post(
    "/posts/:postId",
    validate({ params: likePostParamSchema }),
    asyncHandler(controller.likePost)
  );
  router.delete(
    "/posts/:postId",
    validate({ params: likePostParamSchema }),
    asyncHandler(controller.unlikePost)
  );

  router.post(
    "/comments/:commentId",
    validate({ params: likeCommentParamSchema }),
    asyncHandler(controller.likeComment)
  );
  router.delete(
    "/comments/:commentId",
    validate({ params: likeCommentParamSchema }),
    asyncHandler(controller.unlikeComment)
  );

  return router;
}

export const likesRouter = createLikesRouter();
