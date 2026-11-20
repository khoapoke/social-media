import type { Request, Response } from "express";
import { postsService, type PostsService } from "./posts.service.js";
import type { CreatePostInput, FeedQuery, UpdatePostInput } from "./posts.schema.js";

export class PostsController {
  constructor(private readonly service: PostsService = postsService) {}

  getFeed = async (req: Request, res: Response): Promise<void> => {
    const posts = await this.service.getFeed(
      req.user!.id,
      req.query as unknown as FeedQuery
    );
    res.status(200).json({ success: true, data: posts });
  };

  getUserPosts = async (req: Request, res: Response): Promise<void> => {
    const posts = await this.service.getUserPosts(
      req.user!.id,
      String(req.params.userId),
      req.query as unknown as FeedQuery
    );
    res.status(200).json({ success: true, data: posts });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const post = await this.service.getPostById(req.user!.id, String(req.params.postId));
    res.status(200).json({ success: true, data: post });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const post = await this.service.createPost(req.user!.id, req.body as CreatePostInput);
    res.status(201).json({ success: true, data: post });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const post = await this.service.updatePost(
      req.user!.id,
      String(req.params.postId),
      req.body as UpdatePostInput
    );
    res.status(200).json({ success: true, data: post });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.service.deletePost(
      req.user!.id,
      String(req.params.postId),
      req.user!.role === "ADMIN"
    );
    res.status(200).json({ success: true, message: "Đã xóa bài viết" });
  };
}

export const postsController = new PostsController();
