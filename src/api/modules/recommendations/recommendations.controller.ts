import type { Request, Response } from "express";
import {
  recommendationsService,
  type RecommendationsService,
} from "./recommendations.service.js";
import type { FriendSuggestionsQuery } from "./recommendations.schema.js";

export class RecommendationsController {
  constructor(private readonly service: RecommendationsService = recommendationsService) {}

  getFriendSuggestions = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getFriendSuggestions(
      req.user!.id,
      req.query as unknown as FriendSuggestionsQuery
    );
    res.status(200).json({
      success: true,
      data: result.suggestions,
      meta: result.meta,
    });
  };

  dismiss = async (req: Request, res: Response): Promise<void> => {
    await this.service.dismissSuggestion(req.user!.id, String(req.params.targetUserId));
    res.status(200).json({
      success: true,
      message: "Đã ẩn người dùng này khỏi danh sách gợi ý kết bạn",
    });
  };

  undoDismiss = async (req: Request, res: Response): Promise<void> => {
    await this.service.undoDismissSuggestion(req.user!.id, String(req.params.targetUserId));
    res.status(200).json({
      success: true,
      message: "Đã khôi phục người dùng vào danh sách gợi ý",
    });
  };
}

export const recommendationsController = new RecommendationsController();
