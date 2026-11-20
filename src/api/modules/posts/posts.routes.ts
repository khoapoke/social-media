import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { postsController, type PostsController } from "./posts.controller.js";
import {
  createPostSchema,
  feedQuerySchema,
  postAuthorIdParamSchema,
  postIdParamSchema,
  updatePostSchema,
} from "./posts.schema.js";

export function createPostsRouter(
  controller: PostsController = postsController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get(
    "/feed",
    validate({ query: feedQuerySchema }),
    asyncHandler(controller.getFeed)
  );

  router.get(
    "/user/:userId",
    validate({ params: postAuthorIdParamSchema, query: feedQuerySchema }),
    asyncHandler(controller.getUserPosts)
  );

  router.get(
    "/:postId",
    validate({ params: postIdParamSchema }),
    asyncHandler(controller.getById)
  );

  router.post(
    "/",
    validate({ body: createPostSchema }),
    asyncHandler(controller.create)
  );

  router.patch(
    "/:postId",
    validate({ params: postIdParamSchema, body: updatePostSchema }),
    asyncHandler(controller.update)
  );

  router.delete(
    "/:postId",
    validate({ params: postIdParamSchema }),
    asyncHandler(controller.remove)
  );

  return router;
}

export const postsRouter = createPostsRouter();
