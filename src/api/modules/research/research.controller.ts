import type { Request, Response } from "express";
import { researchService, type ResearchService } from "./research.service.js";

export class ResearchController {
  constructor(private readonly service: ResearchService = researchService) {}

  summary = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getSummary();
    res.status(200).json({ success: true, data });
  };

  nodeRecommendations = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getLinkPredictionForNode(String(req.params.nodeId));
    res.status(200).json({ success: true, data });
  };

  anomalyAlerts = async (req: Request, res: Response): Promise<void> => {
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20) || 20));
    const onlyFlagged = String(req.query.onlyFlagged ?? "false") === "true";

    const data = await this.service.getOfflineAnomalyAlerts(page, limit, onlyFlagged);
    res.status(200).json({ success: true, data });
  };

  syncStatus = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getNeo4jSyncStatus();
    res.status(200).json({ success: true, data });
  };
}

export const researchController = new ResearchController();
