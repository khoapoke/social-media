import { Router } from "express";
import { authenticate, type createAuthenticateMiddleware } from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { reportsController, type ReportsController } from "./reports.controller.js";
import { createReportSchema } from "./reports.schema.js";

export function createReportsRouter(
  controller: ReportsController = reportsController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.post("/", validate({ body: createReportSchema }), asyncHandler(controller.create));
  router.get("/mine", asyncHandler(controller.listMine));

  return router;
}

export const reportsRouter = createReportsRouter();
