import { BadRequestError, NotFoundError } from "../../shared/errors/AppError.js";
import { buildUserSearchText, normalizeVietnamese } from "../../shared/utils/normalize.js";
import { usersRepository, type UsersRepository } from "./users.repository.js";
import type { SearchUsersQuery, SecurityLogsQuery, UpdateProfileInput } from "./users.schema.js";

export class UsersService {
  constructor(private readonly repo: UsersRepository = usersRepository) {}

  async getProfile(viewerId: string, targetUserId: string) {
    const profile = await this.repo.getProfileById(viewerId, targetUserId);
    if (!profile) {
      throw new NotFoundError("Không tìm thấy người dùng");
    }
    return profile;
  }

  async updateMyProfile(userId: string, input: UpdateProfileInput) {
    const current = await this.repo.findBasicById(userId);
    if (!current) {
      throw new NotFoundError("Không tìm thấy người dùng");
    }

    const nextDisplayName = input.displayName ?? current.displayName;
    const searchNormalized =
      input.displayName !== undefined
        ? buildUserSearchText(nextDisplayName, current.username)
        : undefined;

    const dedupInterests =
      input.interests !== undefined
        ? Array.from(new Set(input.interests.map((tag) => tag.trim().toLowerCase())))
        : undefined;

    const updated = await this.repo.updateProfile({
      userId,
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(searchNormalized !== undefined ? { searchNormalized } : {}),
      ...(input.bio !== undefined ? { bio: input.bio } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      ...(dedupInterests !== undefined ? { interests: dedupInterests } : {}),
    });

    if (!updated) {
      throw new NotFoundError("Không tìm thấy người dùng");
    }
    return updated;
  }

  async searchUsers(viewerId: string, query: SearchUsersQuery) {
    const normalized = normalizeVietnamese(query.q);
    return this.repo.searchUsers(viewerId, normalized, query.limit, query.offset);
  }

  async blockUser(viewerId: string, targetUserId: string): Promise<void> {
    if (viewerId === targetUserId) {
      throw new BadRequestError("Không thể tự chặn chính mình");
    }
    const target = await this.repo.findBasicById(targetUserId);
    if (!target) {
      throw new NotFoundError("Không tìm thấy người dùng cần chặn");
    }
    await this.repo.blockUser(viewerId, targetUserId);
  }

  async unblockUser(viewerId: string, targetUserId: string): Promise<void> {
    const removed = await this.repo.unblockUser(viewerId, targetUserId);
    if (!removed) {
      throw new NotFoundError("Người dùng này không nằm trong danh sách chặn");
    }
  }

  async listBlockedUsers(viewerId: string) {
    return this.repo.listBlockedUsers(viewerId);
  }

  async getMySecurityLogs(userId: string, query: SecurityLogsQuery) {
    const data = await this.repo.getSecurityLogs(userId, query.limit);
    return {
      ...data,
      warning:
        data.failedLoginsLast24h >= 5
          ? `Phát hiện ${data.failedLoginsLast24h} lần đăng nhập thất bại trong 24 giờ qua. Bạn nên đổi mật khẩu để bảo vệ tài khoản.`
          : null,
    };
  }
}

export const usersService = new UsersService();
