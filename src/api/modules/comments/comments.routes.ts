import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { commentsController, type CommentsController } from "./comments.controller.js";
import {
  commentIdParamSchema,
  commentPostIdParamSchema,
  createCommentSchema,
  listCommentsQuerySchema,
  updateCommentSchema,
} from "./comments.schema.js";

export function createCommentsRouter(
  controller: CommentsController = commentsController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get(
    "/post/:postId",
    validate({ params: commentPostIdParamSchema, query: listCommentsQuerySchema }),
    asyncHandler(controller.listByPost)
  );

  router.post(
    "/post/:postId",
    validate({ params: commentPostIdParamSchema, body: createCommentSchema }),
    asyncHandler(controller.create)
  );

  router.patch(
    "/:commentId",
    validate({ params: commentIdParamSchema, body: updateCommentSchema }),
    asyncHandler(controller.update)
  );

  router.delete(
    "/:commentId",
    validate({ params: commentIdParamSchema }),
    asyncHandler(controller.remove)
  );

  return router;
}

export const commentsRouter = createCommentsRouter();
