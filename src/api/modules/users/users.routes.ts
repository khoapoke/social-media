import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { usersController, type UsersController } from "./users.controller.js";
import {
  searchUsersQuerySchema,
  securityLogsQuerySchema,
  updateProfileSchema,
  userIdParamSchema,
} from "./users.schema.js";

export function createUsersRouter(
  controller: UsersController = usersController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/",
    validate({ query: searchUsersQuerySchema }),
    asyncHandler(controller.search)
  );

  router.patch(
    "/me/profile",
    validate({ body: updateProfileSchema }),
    asyncHandler(controller.updateMyProfile)
  );

  router.get("/me/blocked", asyncHandler(controller.listBlockedUsers));

  router.get(
    "/me/security-logs",
    validate({ query: securityLogsQuerySchema }),
    asyncHandler(controller.getSecurityLogs)
  );

  router.get(
    "/:userId",
    validate({ params: userIdParamSchema }),
    asyncHandler(controller.getProfile)
  );

  router.post(
    "/:userId/block",
    validate({ params: userIdParamSchema }),
    asyncHandler(controller.blockUser)
  );

  router.delete(
    "/:userId/block",
    validate({ params: userIdParamSchema }),
    asyncHandler(controller.unblockUser)
  );

  return router;
}

export const usersRouter = createUsersRouter();
