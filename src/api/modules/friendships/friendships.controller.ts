import type { Request, Response } from "express";
import { friendshipsService, type FriendshipsService } from "./friendships.service.js";
import type { ListFriendsQuery } from "./friendships.schema.js";

export class FriendshipsController {
  constructor(private readonly service: FriendshipsService = friendshipsService) {}

  listFriends = async (req: Request, res: Response): Promise<void> => {
    const friends = await this.service.listFriends(
      req.user!.id,
      req.query as unknown as ListFriendsQuery
    );
    res.status(200).json({ success: true, data: friends });
  };

  listIncoming = async (req: Request, res: Response): Promise<void> => {
    const requests = await this.service.listIncomingRequests(req.user!.id);
    res.status(200).json({ success: true, data: requests });
  };

  listOutgoing = async (req: Request, res: Response): Promise<void> => {
    const requests = await this.service.listOutgoingRequests(req.user!.id);
    res.status(200).json({ success: true, data: requests });
  };

  sendRequest = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.sendFriendRequest(
      req.user!.id,
      String(req.params.targetUserId)
    );
    res.status(201).json({
      success: true,
      data,
      message: "Đã gửi lời mời kết bạn",
    });
  };

  acceptRequest = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.acceptFriendRequest(
      req.user!.id,
      String(req.params.requesterId)
    );
    res.status(200).json({
      success: true,
      data,
      message: "Đã chấp nhận lời mời kết bạn",
    });
  };

  rejectRequest = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.rejectFriendRequest(
      req.user!.id,
      String(req.params.requesterId)
    );
    res.status(200).json({
      success: true,
      data,
      message: "Đã từ chối lời mời kết bạn",
    });
  };

  cancelRequest = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.cancelFriendRequest(
      req.user!.id,
      String(req.params.targetUserId)
    );
    res.status(200).json({
      success: true,
      data,
      message: "Đã hủy lời mời kết bạn",
    });
  };

  unfriend = async (req: Request, res: Response): Promise<void> => {
    await this.service.unfriend(req.user!.id, String(req.params.friendId));
    res.status(200).json({
      success: true,
      message: "Đã hủy kết bạn",
    });
  };
}

export const friendshipsController = new FriendshipsController();
