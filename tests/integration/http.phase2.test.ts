import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/api/app.js";
import { signAccessToken } from "../../src/api/config/jwt.js";
import type { AuthRepository, SessionRecord, UserAuthRecord } from "../../src/api/modules/auth/auth.repository.js";
import { CommentsController } from "../../src/api/modules/comments/comments.controller.js";
import type { CommentsRepository } from "../../src/api/modules/comments/comments.repository.js";
import { createCommentsRouter } from "../../src/api/modules/comments/comments.routes.js";
import { CommentsService } from "../../src/api/modules/comments/comments.service.js";
import { FriendshipsController } from "../../src/api/modules/friendships/friendships.controller.js";
import type { FriendshipsRepository } from "../../src/api/modules/friendships/friendships.repository.js";
import { createFriendshipsRouter } from "../../src/api/modules/friendships/friendships.routes.js";
import { FriendshipsService } from "../../src/api/modules/friendships/friendships.service.js";
import { LikesController } from "../../src/api/modules/likes/likes.controller.js";
import type { LikesRepository } from "../../src/api/modules/likes/likes.repository.js";
import { createLikesRouter } from "../../src/api/modules/likes/likes.routes.js";
import { LikesService } from "../../src/api/modules/likes/likes.service.js";
import { PostsController } from "../../src/api/modules/posts/posts.controller.js";
import type { PostsRepository } from "../../src/api/modules/posts/posts.repository.js";
import { createPostsRouter } from "../../src/api/modules/posts/posts.routes.js";
import { PostsService } from "../../src/api/modules/posts/posts.service.js";
import { RecommendationsController } from "../../src/api/modules/recommendations/recommendations.controller.js";
import type { RecommendationsRepository } from "../../src/api/modules/recommendations/recommendations.repository.js";
import { createRecommendationsRouter } from "../../src/api/modules/recommendations/recommendations.routes.js";
import { RecommendationsService } from "../../src/api/modules/recommendations/recommendations.service.js";
import { ReportsController } from "../../src/api/modules/reports/reports.controller.js";
import type { ReportsRepository } from "../../src/api/modules/reports/reports.repository.js";
import { createReportsRouter } from "../../src/api/modules/reports/reports.routes.js";
import { ReportsService } from "../../src/api/modules/reports/reports.service.js";
import { createAuthenticateMiddleware } from "../../src/api/shared/middleware/authenticate.js";

describe("HTTP Integration - Phase 2 (Social, Recommendations, Reports)", () => {
  const userId = "00000000-0000-4000-8000-000000000002";
  const targetUserId = "00000000-0000-4000-8000-000000000006";
  const postId = "10000000-0000-4000-8000-000000000001";
  const sessionId = "20000000-0000-4000-8000-000000000001";

  const mockUser: UserAuthRecord = {
    id: userId,
    email: "minhan@weylume.local",
    username: "minhan",
    passwordHash: "hash",
    displayName: "Nguyễn Minh An",
    bio: "",
    avatarUrl: null,
    interests: ["neo4j", "bigdata"],
    role: "USER",
    status: "ACTIVE",
    suspendedUntil: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const mockSession: SessionRecord = {
    id: sessionId,
    refreshTokenHash: "rhash",
    userAgent: "vitest",
    ipAddress: "127.0.0.1",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    revokedAt: null,
    createdAt: new Date().toISOString(),
  };

  const token = signAccessToken({
    sub: userId,
    email: mockUser.email,
    username: mockUser.username,
    role: "USER",
    sessionId,
  });

  it("handles create post -> like -> comment -> friend request -> recommendations -> report", async () => {
    const authMw = createAuthenticateMiddleware({
      findActiveSessionWithUser: vi
        .fn()
        .mockResolvedValue({ user: mockUser, session: mockSession }),
    } as unknown as AuthRepository);
    const postsRepo = {
      createPost: vi.fn(async (params) => ({
        id: postId,
        content: params.content,
        mediaUrls: params.mediaUrls,
        visibility: params.visibility,
        status: "ACTIVE",
        hashtags: params.hashtags,
        likeCount: 0,
        commentCount: 0,
        isLikedByMe: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        author: { id: userId, username: "minhan", displayName: "Nguyễn Minh An", avatarUrl: null },
      })),
    } as unknown as PostsRepository;

    const likesRepo = {
      likePost: vi.fn().mockResolvedValue({ liked: true, likeCount: 1 }),
    } as unknown as LikesRepository;

    const commentsRepo = {
      canAccessPost: vi.fn().mockResolvedValue({ accessible: true, postAuthorId: userId }),
      createComment: vi.fn(async (params) => ({
        id: "30000000-0000-4000-8000-000000000001",
        postId: params.postId,
        content: params.content,
        likeCount: 0,
        isLikedByMe: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        author: { id: userId, username: "minhan", displayName: "Nguyễn Minh An", avatarUrl: null },
      })),
    } as unknown as CommentsRepository;

    const friendshipsRepo = {
      sendFriendRequest: vi
        .fn()
        .mockResolvedValue({ outcome: "SENT", pairKey: `${userId}#${targetUserId}` }),
    } as unknown as FriendshipsRepository;

    const recommendationsRepo = {
      findGraphCandidates: vi.fn().mockResolvedValue([
        {
          id: targetUserId,
          username: "hagiang",
          displayName: "Hoàng Hà Giang",
          bio: "",
          avatarUrl: null,
          interests: ["ml"],
          mutualFriendCount: 2,
          mutualFriendNames: ["Trần Thanh Bình", "Phạm Quang Dũng"],
          sharedInterests: [],
          adamicAdar: 1.55,
          resourceAllocation: 0.75,
          jaccard: 0.4,
          mlScore: null,
          finalScore: 0.49,
          source: "GRAPH_REALTIME",
          reason: "Có 2 bạn chung: Trần Thanh Bình, Phạm Quang Dũng",
        },
      ]),
      findColdStartCandidates: vi.fn().mockResolvedValue([]),
      dismissSuggestion: vi.fn().mockResolvedValue(true),
    } as unknown as RecommendationsRepository;

    const reportsRepo = {
      createReport: vi.fn().mockResolvedValue({
        outcome: "CREATED",
        report: {
          id: "40000000-0000-4000-8000-000000000001",
          targetType: "POST",
          targetId: postId,
          reason: "SPAM",
          description: "Bài viết spam lặp lại",
          status: "PENDING",
          createdAt: new Date().toISOString(),
        },
      }),
    } as unknown as ReportsRepository;

    const app = createApp({
      postsRoutes: createPostsRouter(new PostsController(new PostsService(postsRepo)), authMw),
      likesRoutes: createLikesRouter(new LikesController(new LikesService(likesRepo)), authMw),
      commentsRoutes: createCommentsRouter(
        new CommentsController(new CommentsService(commentsRepo)),
        authMw
      ),
      friendshipsRoutes: createFriendshipsRouter(
        new FriendshipsController(new FriendshipsService(friendshipsRepo)),
        authMw
      ),
      recommendationsRoutes: createRecommendationsRouter(
        new RecommendationsController(new RecommendationsService(recommendationsRepo)),
        authMw
      ),
      reportsRoutes: createReportsRouter(
        new ReportsController(new ReportsService(reportsRepo)),
        authMw
      ),
    });

    const postRes = await request(app)
      .post("/api/v1/posts")
      .set("Authorization", `Bearer ${token}`)
      .send({ content: "Xin chào #Neo4j #BigData!", visibility: "PUBLIC" });
    expect(postRes.status).toBe(201);
    expect(postRes.body.data.hashtags).toEqual(["neo4j", "bigdata"]);

    const likeRes = await request(app)
      .post(`/api/v1/likes/posts/${postId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(likeRes.status).toBe(200);
    expect(likeRes.body.data).toEqual({ liked: true, likeCount: 1 });

    const commentRes = await request(app)
      .post(`/api/v1/comments/post/${postId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ content: "Bài viết rất hay!" });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.data.content).toBe("Bài viết rất hay!");

    const recRes = await request(app)
      .get("/api/v1/recommendations/friends?limit=5")
      .set("Authorization", `Bearer ${token}`);
    expect(recRes.status).toBe(200);
    expect(recRes.body.data[0].username).toBe("hagiang");
    expect(recRes.body.meta.graphBasedCount).toBe(1);

    const reqFriendRes = await request(app)
      .post(`/api/v1/friendships/requests/${targetUserId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(reqFriendRes.status).toBe(201);
    expect(reqFriendRes.body.data.status).toBe("PENDING");

    const reportRes = await request(app)
      .post("/api/v1/reports")
      .set("Authorization", `Bearer ${token}`)
      .send({
        targetType: "POST",
        targetId: postId,
        reason: "SPAM",
        description: "Bài viết spam lặp lại",
      });
    expect(reportRes.status).toBe(201);
    expect(reportRes.body.data.status).toBe("PENDING");
  });
});
