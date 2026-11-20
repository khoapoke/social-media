import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { authRateLimiter } from "../../shared/middleware/rateLimiter.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { authController, type AuthController } from "./auth.controller.js";
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  sessionIdParamSchema,
} from "./auth.schema.js";

export function createAuthRouter(
  controller: AuthController = authController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();

  router.post(
    "/register",
    authRateLimiter,
    validate({ body: registerSchema }),
    asyncHandler(controller.register)
  );

  router.post(
    "/login",
    authRateLimiter,
    validate({ body: loginSchema }),
    asyncHandler(controller.login)
  );

  router.post(
    "/refresh",
    authRateLimiter,
    validate({ body: refreshSchema }),
    asyncHandler(controller.refresh)
  );

  router.post("/logout", authMiddleware, asyncHandler(controller.logout));
  router.post("/logout-all", authMiddleware, asyncHandler(controller.logoutAll));
  router.get("/me", authMiddleware, asyncHandler(controller.me));

  router.patch(
    "/change-password",
    authMiddleware,
    validate({ body: changePasswordSchema }),
    asyncHandler(controller.changePassword)
  );

  router.get("/sessions", authMiddleware, asyncHandler(controller.listSessions));
  router.delete(
    "/sessions/:sessionId",
    authMiddleware,
    validate({ params: sessionIdParamSchema }),
    asyncHandler(controller.revokeSession)
  );

  return router;
}

export const authRouter = createAuthRouter();
