import { NotFoundError } from "../../shared/errors/AppError.js";
import { likesRepository, type LikesRepository } from "./likes.repository.js";

export class LikesService {
  constructor(private readonly repo: LikesRepository = likesRepository) {}

  async likePost(userId: string, postId: string) {
    const result = await this.repo.likePost(userId, postId);
    if (!result) throw new NotFoundError("Không tìm thấy bài viết");
    return result;
  }

  async unlikePost(userId: string, postId: string) {
    const result = await this.repo.unlikePost(userId, postId);
    if (!result) throw new NotFoundError("Không tìm thấy bài viết");
    return result;
  }

  async likeComment(userId: string, commentId: string) {
    const result = await this.repo.likeComment(userId, commentId);
    if (!result) throw new NotFoundError("Không tìm thấy bình luận");
    return result;
  }

  async unlikeComment(userId: string, commentId: string) {
    const result = await this.repo.unlikeComment(userId, commentId);
    if (!result) throw new NotFoundError("Không tìm thấy bình luận");
    return result;
  }
}

export const likesService = new LikesService();
