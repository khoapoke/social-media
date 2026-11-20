import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError.js";
import { extractHashtags } from "../../shared/utils/activity.js";
import { postsRepository, type PostsRepository } from "./posts.repository.js";
import type { CreatePostInput, FeedQuery, UpdatePostInput } from "./posts.schema.js";

export class PostsService {
  constructor(private readonly repo: PostsRepository = postsRepository) {}

  async createPost(authorId: string, input: CreatePostInput) {
    const hashtags = extractHashtags(input.content, input.hashtags);
    return this.repo.createPost({
      authorId,
      content: input.content,
      visibility: input.visibility,
      mediaUrls: input.mediaUrls,
      hashtags,
    });
  }

  async getPostById(viewerId: string, postId: string) {
    const post = await this.repo.getPostById(viewerId, postId);
    if (!post) {
      throw new NotFoundError("Không tìm thấy bài viết hoặc bạn không có quyền xem");
    }
    return post;
  }

  async getFeed(viewerId: string, query: FeedQuery) {
    return this.repo.getFeed(viewerId, query.limit, query.offset, {
      ...(query.hashtag ? { hashtag: query.hashtag } : {}),
      scope: query.scope,
    });
  }

  async getUserPosts(viewerId: string, targetUserId: string, query: FeedQuery) {
    return this.repo.getUserPosts(viewerId, targetUserId, query.limit, query.offset);
  }

  async updatePost(userId: string, postId: string, input: UpdatePostInput) {
    const owner = await this.repo.findPostOwner(postId);
    if (!owner || owner.status !== "ACTIVE") {
      throw new NotFoundError("Không tìm thấy bài viết");
    }
    if (owner.authorId !== userId) {
      throw new ForbiddenError("Bạn chỉ có thể chỉnh sửa bài viết của chính mình");
    }

    const hashtags =
      input.content !== undefined || input.hashtags !== undefined
        ? extractHashtags(input.content ?? "", input.hashtags ?? [])
        : undefined;

    const updated = await this.repo.updatePost({
      postId,
      viewerId: userId,
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      ...(input.mediaUrls !== undefined ? { mediaUrls: input.mediaUrls } : {}),
      ...(hashtags !== undefined ? { hashtags } : {}),
    });

    if (!updated) {
      throw new NotFoundError("Không tìm thấy bài viết");
    }
    return updated;
  }

  async deletePost(userId: string, postId: string, isAdmin = false): Promise<void> {
    const owner = await this.repo.findPostOwner(postId);
    if (!owner || owner.status === "DELETED") {
      throw new NotFoundError("Không tìm thấy bài viết");
    }
    if (owner.authorId !== userId && !isAdmin) {
      throw new ForbiddenError("Bạn không có quyền xóa bài viết này");
    }
    await this.repo.softDeletePost(postId);
  }
}

export const postsService = new PostsService();
