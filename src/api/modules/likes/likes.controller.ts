import type { Request, Response } from "express";
import { likesService, type LikesService } from "./likes.service.js";

export class LikesController {
  constructor(private readonly service: LikesService = likesService) {}

  likePost = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.likePost(req.user!.id, String(req.params.postId));
    res.status(200).json({ success: true, data });
  };

  unlikePost = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.unlikePost(req.user!.id, String(req.params.postId));
    res.status(200).json({ success: true, data });
  };

  likeComment = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.likeComment(req.user!.id, String(req.params.commentId));
    res.status(200).json({ success: true, data });
  };

  unlikeComment = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.unlikeComment(req.user!.id, String(req.params.commentId));
    res.status(200).json({ success: true, data });
  };
}

export const likesController = new LikesController();
