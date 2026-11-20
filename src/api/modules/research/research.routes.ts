import { Router } from "express";
import { z } from "zod";
import {
  authenticate,
  requireRole,
  type createAuthenticateMiddleware,
} from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { researchController, type ResearchController } from "./research.controller.js";

const nodeIdParamSchema = z.object({
  nodeId: z.string().regex(/^\d+$/, "nodeId phải là số nguyên không âm"),
});

export function createResearchRouter(
  controller: ResearchController = researchController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get("/summary", asyncHandler(controller.summary));
  router.get(
    "/link-prediction/node/:nodeId",
    validate({ params: nodeIdParamSchema }),
    asyncHandler(controller.nodeRecommendations)
  );
  router.get("/anomalies", requireRole("ADMIN"), asyncHandler(controller.anomalyAlerts));
  router.get("/sync-status", requireRole("ADMIN"), asyncHandler(controller.syncStatus));

  return router;
}

export const researchRouter = createResearchRouter();
