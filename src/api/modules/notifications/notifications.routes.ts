import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import {
  notificationsController,
  type NotificationsController,
} from "./notifications.controller.js";
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from "./notifications.schema.js";

export function createNotificationsRouter(
  controller: NotificationsController = notificationsController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get(
    "/",
    validate({ query: listNotificationsQuerySchema }),
    asyncHandler(controller.list)
  );
  router.patch("/read-all", asyncHandler(controller.markAllAsRead));
  router.patch(
    "/:notificationId/read",
    validate({ params: notificationIdParamSchema }),
    asyncHandler(controller.markAsRead)
  );

  return router;
}

export const notificationsRouter = createNotificationsRouter();
