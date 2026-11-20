import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError.js";
import { commentsRepository, type CommentsRepository } from "./comments.repository.js";
import type {
  CreateCommentInput,
  ListCommentsQuery,
  UpdateCommentInput,
} from "./comments.schema.js";

export class CommentsService {
  constructor(private readonly repo: CommentsRepository = commentsRepository) {}

  async listByPost(viewerId: string, postId: string, query: ListCommentsQuery) {
    const access = await this.repo.canAccessPost(viewerId, postId);
    if (!access.accessible) {
      throw new NotFoundError("Không tìm thấy bài viết hoặc bạn không có quyền xem");
    }
    return this.repo.listByPost(viewerId, postId, query.limit, query.offset);
  }

  async createComment(authorId: string, postId: string, input: CreateCommentInput) {
    const access = await this.repo.canAccessPost(authorId, postId);
    if (!access.accessible || !access.postAuthorId) {
      throw new NotFoundError("Không tìm thấy bài viết để bình luận");
    }

    return this.repo.createComment({
      authorId,
      postId,
      postAuthorId: access.postAuthorId,
      content: input.content,
    });
  }

  async updateComment(userId: string, commentId: string, input: UpdateCommentInput) {
    const meta = await this.repo.findCommentMeta(commentId);
    if (!meta || meta.status !== "ACTIVE") {
      throw new NotFoundError("Không tìm thấy bình luận");
    }
    if (meta.authorId !== userId) {
      throw new ForbiddenError("Bạn chỉ có thể chỉnh sửa bình luận của chính mình");
    }

    const updated = await this.repo.updateComment(userId, commentId, meta.postId, input.content);
    if (!updated) {
      throw new NotFoundError("Không tìm thấy bình luận");
    }
    return updated;
  }

  async deleteComment(userId: string, commentId: string, isAdmin = false): Promise<void> {
    const meta = await this.repo.findCommentMeta(commentId);
    if (!meta || meta.status === "DELETED") {
      throw new NotFoundError("Không tìm thấy bình luận");
    }
    if (meta.authorId !== userId && meta.postAuthorId !== userId && !isAdmin) {
      throw new ForbiddenError("Bạn không có quyền xóa bình luận này");
    }
    await this.repo.softDeleteComment(commentId);
  }
}

export const commentsService = new CommentsService();
