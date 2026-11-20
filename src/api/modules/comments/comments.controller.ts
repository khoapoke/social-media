import type { Request, Response } from "express";
import { commentsService, type CommentsService } from "./comments.service.js";
import type {
  CreateCommentInput,
  ListCommentsQuery,
  UpdateCommentInput,
} from "./comments.schema.js";

export class CommentsController {
  constructor(private readonly service: CommentsService = commentsService) {}

  listByPost = async (req: Request, res: Response): Promise<void> => {
    const comments = await this.service.listByPost(
      req.user!.id,
      String(req.params.postId),
      req.query as unknown as ListCommentsQuery
    );
    res.status(200).json({ success: true, data: comments });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const comment = await this.service.createComment(
      req.user!.id,
      String(req.params.postId),
      req.body as CreateCommentInput
    );
    res.status(201).json({ success: true, data: comment });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const comment = await this.service.updateComment(
      req.user!.id,
      String(req.params.commentId),
      req.body as UpdateCommentInput
    );
    res.status(200).json({ success: true, data: comment });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.service.deleteComment(
      req.user!.id,
      String(req.params.commentId),
      req.user!.role === "ADMIN"
    );
    res.status(200).json({ success: true, message: "Đã xóa bình luận" });
  };
}

export const commentsController = new CommentsController();
