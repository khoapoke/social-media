import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  friendshipsRepository,
  type FriendshipsRepository,
} from "./friendships.repository.js";
import type { ListFriendsQuery } from "./friendships.schema.js";

export class FriendshipsService {
  constructor(private readonly repo: FriendshipsRepository = friendshipsRepository) {}

  async listFriends(userId: string, query: ListFriendsQuery) {
    return this.repo.listFriends(userId, query.limit, query.offset);
  }

  async listIncomingRequests(userId: string) {
    return this.repo.listIncomingRequests(userId);
  }

  async listOutgoingRequests(userId: string) {
    return this.repo.listOutgoingRequests(userId);
  }

  async sendFriendRequest(requesterId: string, targetUserId: string) {
    if (requesterId === targetUserId) {
      throw new BadRequestError("Không thể tự gửi lời mời kết bạn cho chính mình");
    }

    const result = await this.repo.sendFriendRequest(requesterId, targetUserId);
    switch (result.outcome) {
      case "TARGET_NOT_FOUND":
        throw new NotFoundError("Không tìm thấy người dùng mục tiêu");
      case "BLOCKED":
        throw new ForbiddenError("Không thể gửi lời mời kết bạn do đang có trạng thái chặn");
      case "ALREADY_FRIENDS":
        throw new ConflictError("Hai người đã là bạn bè");
      case "ALREADY_SENT":
        throw new ConflictError("Bạn đã gửi lời mời kết bạn tới người này rồi");
      case "INCOMING_EXISTS":
        throw new ConflictError(
          "Người này đã gửi lời mời kết bạn cho bạn. Hãy chấp nhận lời mời trong danh sách đến."
        );
      case "SENT":
        return { pairKey: result.pairKey, status: "PENDING" as const };
    }
  }

  async acceptFriendRequest(addresseeId: string, requesterId: string) {
    const res = await this.repo.acceptFriendRequest(addresseeId, requesterId);
    if (res.outcome === "NOT_FOUND") {
      throw new NotFoundError("Không tìm thấy lời mời kết bạn đang chờ phản hồi");
    }
    return { status: "ACCEPTED" as const };
  }

  async rejectFriendRequest(addresseeId: string, requesterId: string) {
    const res = await this.repo.rejectFriendRequest(addresseeId, requesterId);
    if (res.outcome === "NOT_FOUND") {
      throw new NotFoundError("Không tìm thấy lời mời kết bạn đang chờ phản hồi");
    }
    return { status: "REJECTED" as const };
  }

  async cancelFriendRequest(requesterId: string, targetUserId: string) {
    const res = await this.repo.cancelFriendRequest(requesterId, targetUserId);
    if (res.outcome === "NOT_FOUND") {
      throw new NotFoundError("Không tìm thấy lời mời kết bạn đã gửi");
    }
    return { status: "CANCELLED" as const };
  }

  async unfriend(userId: string, friendId: string) {
    const res = await this.repo.unfriend(userId, friendId);
    if (res.outcome === "NOT_FOUND") {
      throw new NotFoundError("Hai người hiện không phải là bạn bè");
    }
  }
}

export const friendshipsService = new FriendshipsService();
