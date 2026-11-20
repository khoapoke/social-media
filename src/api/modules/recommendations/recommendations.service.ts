import { BadRequestError, NotFoundError } from "../../shared/errors/AppError.js";
import {
  recommendationsRepository,
  type FriendSuggestionCandidate,
  type RecommendationsRepository,
} from "./recommendations.repository.js";
import type { FriendSuggestionsQuery } from "./recommendations.schema.js";

export class RecommendationsService {
  constructor(
    private readonly repo: RecommendationsRepository = recommendationsRepository
  ) {}

  async getFriendSuggestions(
    userId: string,
    query: FriendSuggestionsQuery
  ): Promise<{
    suggestions: FriendSuggestionCandidate[];
    meta: {
      total: number;
      graphBasedCount: number;
      coldStartCount: number;
      mlEnhancedCount: number;
    };
  }> {
    const graphCandidates = await this.repo.findGraphCandidates(userId, query.limit);
    const remaining = query.limit - graphCandidates.length;

    let coldStartCandidates: FriendSuggestionCandidate[] = [];
    if (remaining > 0) {
      const excludeIds = graphCandidates.map((c) => c.id);
      coldStartCandidates = await this.repo.findColdStartCandidates(
        userId,
        excludeIds,
        remaining
      );
    }

    const suggestions = [...graphCandidates, ...coldStartCandidates];
    return {
      suggestions,
      meta: {
        total: suggestions.length,
        graphBasedCount: suggestions.filter((s) => s.mutualFriendCount > 0).length,
        coldStartCount: suggestions.filter((s) => s.source === "COLD_START").length,
        mlEnhancedCount: suggestions.filter((s) => s.mlScore !== null).length,
      },
    };
  }

  async dismissSuggestion(userId: string, targetUserId: string): Promise<void> {
    if (userId === targetUserId) {
      throw new BadRequestError("Không thể ẩn chính mình");
    }
    const ok = await this.repo.dismissSuggestion(userId, targetUserId);
    if (!ok) {
      throw new NotFoundError("Không tìm thấy người dùng mục tiêu");
    }
  }

  async undoDismissSuggestion(userId: string, targetUserId: string): Promise<void> {
    const removed = await this.repo.undoDismissSuggestion(userId, targetUserId);
    if (!removed) {
      throw new NotFoundError("Người dùng này không nằm trong danh sách đã ẩn gợi ý");
    }
  }
}

export const recommendationsService = new RecommendationsService();
