import { describe, expect, it, vi } from "vitest";
import type { FriendshipsRepository } from "../../src/api/modules/friendships/friendships.repository.js";
import { FriendshipsService } from "../../src/api/modules/friendships/friendships.service.js";
import type { PostsRepository } from "../../src/api/modules/posts/posts.repository.js";
import { PostsService } from "../../src/api/modules/posts/posts.service.js";
import type {
  FriendSuggestionCandidate,
  RecommendationsRepository,
} from "../../src/api/modules/recommendations/recommendations.repository.js";
import { RecommendationsService } from "../../src/api/modules/recommendations/recommendations.service.js";
import type { ReportsRepository } from "../../src/api/modules/reports/reports.repository.js";
import { ReportsService } from "../../src/api/modules/reports/reports.service.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from "../../src/api/shared/errors/AppError.js";
import { buildPairKey, extractHashtags } from "../../src/api/shared/utils/activity.js";

describe("Phase 2 Services & Graph Helpers", () => {
  it("builds deterministic canonical FriendPair key regardless of argument order", () => {
    const a = "00000000-0000-4000-8000-000000000002";
    const b = "00000000-0000-4000-8000-000000000009";
    expect(buildPairKey(a, b).pairKey).toBe(buildPairKey(b, a).pairKey);
    expect(buildPairKey(b, a).lowId).toBe(a);
    expect(buildPairKey(b, a).highId).toBe(b);
  });

  it("extracts Vietnamese and alphanumeric hashtags uniquely", () => {
    const tags = extractHashtags("Học #Neo4j và #BigData cùng #bigdata #đồ_án!", ["#PySpark"]);
    expect(tags).toEqual(["neo4j", "bigdata", "đồ_án", "pyspark"]);
  });

  it("prevents self friend request and handles opposite incoming request conflict", async () => {
    const mockRepo = {
      sendFriendRequest: vi.fn().mockResolvedValue({ outcome: "INCOMING_EXISTS" }),
    } as unknown as FriendshipsRepository;
    const service = new FriendshipsService(mockRepo);

    await expect(service.sendFriendRequest("u1", "u1")).rejects.toBeInstanceOf(BadRequestError);
    await expect(service.sendFriendRequest("u1", "u2")).rejects.toBeInstanceOf(ConflictError);
  });

  it("combines graph recommendations with cold-start fallback cleanly", async () => {
    const graphCandidate: FriendSuggestionCandidate = {
      id: "cand-1",
      username: "hagiang",
      displayName: "Hoàng Hà Giang",
      bio: "",
      avatarUrl: null,
      interests: ["ml"],
      mutualFriendCount: 2,
      mutualFriendNames: ["Trần Thanh Bình", "Phạm Quang Dũng"],
      sharedInterests: ["ml"],
      adamicAdar: 1.4427,
      resourceAllocation: 0.6667,
      jaccard: 0.5,
      mlScore: 0.87,
      finalScore: 0.78,
      source: "HYBRID_ML",
      reason: "Có 2 bạn chung",
    };

    const coldCandidate: FriendSuggestionCandidate = {
      id: "cand-2",
      username: "thao_vy",
      displayName: "Đặng Thảo Vy",
      bio: "",
      avatarUrl: null,
      interests: ["design"],
      mutualFriendCount: 0,
      mutualFriendNames: [],
      sharedInterests: [],
      adamicAdar: 0,
      resourceAllocation: 0,
      jaccard: 0,
      mlScore: null,
      finalScore: 0.25,
      source: "COLD_START",
      reason: "Thành viên tích cực",
    };

    const findColdStartCandidates = vi.fn().mockResolvedValue([coldCandidate]);
    const mockRepo = {
      findGraphCandidates: vi.fn().mockResolvedValue([graphCandidate]),
      findColdStartCandidates,
    } as unknown as RecommendationsRepository;

    const service = new RecommendationsService(mockRepo);
    const result = await service.getFriendSuggestions("u1", { limit: 5 });

    expect(findColdStartCandidates).toHaveBeenCalledWith("u1", ["cand-1"], 4);
    expect(result.suggestions).toHaveLength(2);
    expect(result.meta).toEqual({
      total: 2,
      graphBasedCount: 1,
      coldStartCount: 1,
      mlEnhancedCount: 1,
    });
  });

  it("blocks non-author from editing someone else's post", async () => {
    const mockRepo = {
      findPostOwner: vi
        .fn()
        .mockResolvedValue({ postId: "p1", authorId: "owner-1", status: "ACTIVE" }),
    } as unknown as PostsRepository;
    const service = new PostsService(mockRepo);

    await expect(
      service.updatePost("other-user", "p1", { content: "hacked" })
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("prevents self reporting and duplicate pending report", async () => {
    const mockRepo = {
      createReport: vi.fn().mockResolvedValue({ outcome: "DUPLICATE_PENDING" }),
    } as unknown as ReportsRepository;
    const service = new ReportsService(mockRepo);

    await expect(
      service.createReport("u1", {
        targetType: "USER",
        targetId: "u1",
        reason: "SPAM",
        description: "",
      })
    ).rejects.toBeInstanceOf(BadRequestError);

    await expect(
      service.createReport("u1", {
        targetType: "USER",
        targetId: "u2",
        reason: "SPAM",
        description: "Spam link",
      })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
