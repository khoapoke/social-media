import crypto from "node:crypto";
import { env } from "../../config/env.js";
import {
  hashToken,
  parseDurationToMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../config/jwt.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../shared/errors/AppError.js";
import { buildUserSearchText } from "../../shared/utils/normalize.js";
import { hashPassword, verifyPassword } from "../../shared/utils/password.js";
import { authRepository, type AuthRepository, type UserAuthRecord } from "./auth.repository.js";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "./auth.schema.js";

export interface ClientMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export interface PublicAuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  role: UserAuthRecord["role"];
  status: UserAuthRecord["status"];
  createdAt: string;
}

export interface AuthTokenResult {
  user: PublicAuthUser;
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

function toPublicAuthUser(user: UserAuthRecord): PublicAuthUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    interests: user.interests,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  constructor(private readonly repo: AuthRepository = authRepository) {}

  private async issueSessionTokens(
    user: UserAuthRecord,
    meta: ClientMeta
  ): Promise<AuthTokenResult> {
    const sessionId = crypto.randomUUID();
    const refreshTtlMs = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
    const expiresAt = new Date(Date.now() + refreshTtlMs).toISOString();

    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      sessionId,
    });
    const refreshToken = signRefreshToken({
      sub: user.id,
      sessionId,
    });

    await this.repo.createSession({
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      expiresAt,
    });

    return {
      user: toPublicAuthUser(user),
      accessToken,
      refreshToken,
      sessionId,
    };
  }

  async register(input: RegisterInput, meta: ClientMeta): Promise<AuthTokenResult> {
    const existing = await this.repo.existsByEmailOrUsername(input.email, input.username);
    if (existing.emailTaken) {
      throw new ConflictError("Email này đã được đăng ký");
    }
    if (existing.usernameTaken) {
      throw new ConflictError("Username này đã được sử dụng");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.repo.createUserWithEvent(
      {
        id: crypto.randomUUID(),
        email: input.email.toLowerCase(),
        username: input.username,
        passwordHash,
        displayName: input.displayName,
        searchNormalized: buildUserSearchText(input.displayName, input.username),
        role: "USER",
      },
      meta
    );

    return this.issueSessionTokens(user, meta);
  }

  async login(input: LoginInput, meta: ClientMeta): Promise<AuthTokenResult> {
    const user = await this.repo.findByEmailOrUsername(input.identifier);
    if (!user) {
      throw new UnauthorizedError("Email/username hoặc mật khẩu không đúng");
    }

    const isPasswordValid = await verifyPassword(user.passwordHash, input.password);
    if (!isPasswordValid) {
      // Ghi nhận LOGIN_FAILED để hệ thống phát hiện brute-force theo cửa sổ 1h/24h
      await this.repo.logAuthEvent({
        userId: user.id,
        eventType: "LOGIN_FAILED",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedError("Email/username hoặc mật khẩu không đúng");
    }

    if (user.status === "BANNED") {
      throw new ForbiddenError("Tài khoản đã bị khóa vĩnh viễn");
    }

    if (user.status === "SUSPENDED") {
      if (!user.suspendedUntil || new Date(user.suspendedUntil).getTime() > Date.now()) {
        throw new ForbiddenError("Tài khoản hiện đang bị tạm đình chỉ");
      }
    }

    await this.repo.logAuthEvent({
      userId: user.id,
      eventType: "LOGIN_SUCCESS",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.issueSessionTokens(user, meta);
  }

  async refresh(refreshToken: string): Promise<AuthTokenResult> {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new UnauthorizedError("Refresh token không hợp lệ hoặc đã hết hạn");
    }

    const active = await this.repo.findActiveSessionWithUser(payload.sub, payload.sessionId);
    if (!active) {
      throw new UnauthorizedError("Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi");
    }

    const incomingHash = hashToken(refreshToken);
    if (active.session.refreshTokenHash !== incomingHash) {
      // Phát hiện tái sử dụng refresh token đã quay vòng -> thu hồi phiên để bảo vệ tài khoản
      await this.repo.revokeSession(payload.sub, payload.sessionId);
      throw new UnauthorizedError("Phát hiện refresh token không khớp, phiên đã bị hủy");
    }

    if (active.user.status === "BANNED") {
      throw new ForbiddenError("Tài khoản đã bị khóa vĩnh viễn");
    }

    if (
      active.user.status === "SUSPENDED" &&
      (!active.user.suspendedUntil || new Date(active.user.suspendedUntil).getTime() > Date.now())
    ) {
      throw new ForbiddenError("Tài khoản đang bị tạm đình chỉ");
    }

    const refreshTtlMs = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
    const newExpiresAt = new Date(Date.now() + refreshTtlMs).toISOString();

    const newAccessToken = signAccessToken({
      sub: active.user.id,
      email: active.user.email,
      username: active.user.username,
      role: active.user.role,
      sessionId: active.session.id,
    });
    const newRefreshToken = signRefreshToken({
      sub: active.user.id,
      sessionId: active.session.id,
    });

    await this.repo.rotateSessionToken(
      active.session.id,
      hashToken(newRefreshToken),
      newExpiresAt
    );

    return {
      user: toPublicAuthUser(active.user),
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      sessionId: active.session.id,
    };
  }

  async logout(userId: string, sessionId: string, meta: ClientMeta): Promise<void> {
    await this.repo.revokeSession(userId, sessionId);
    await this.repo.logAuthEvent({
      userId,
      eventType: "LOGOUT",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async logoutAll(userId: string, meta: ClientMeta): Promise<number> {
    const count = await this.repo.revokeAllSessions(userId);
    await this.repo.logAuthEvent({
      userId,
      eventType: "LOGOUT",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return count;
  }

  async getMe(userId: string): Promise<PublicAuthUser> {
    const user = await this.repo.findById(userId);
    if (!user) {
      throw new NotFoundError("Không tìm thấy người dùng");
    }
    return toPublicAuthUser(user);
  }

  async changePassword(
    userId: string,
    currentSessionId: string,
    input: ChangePasswordInput
  ): Promise<void> {
    const user = await this.repo.findById(userId);
    if (!user) {
      throw new NotFoundError("Không tìm thấy người dùng");
    }

    const valid = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!valid) {
      throw new UnauthorizedError("Mật khẩu hiện tại không chính xác");
    }

    const newHash = await hashPassword(input.newPassword);
    await this.repo.updatePassword(userId, newHash);
    // Thu hồi tất cả các phiên khác ngoài phiên hiện tại
    await this.repo.revokeAllSessions(userId, currentSessionId);
  }

  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await this.repo.listActiveSessions(userId);
    return sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: s.id === currentSessionId,
    }));
  }

  async revokeSessionById(userId: string, targetSessionId: string): Promise<void> {
    const revoked = await this.repo.revokeSession(userId, targetSessionId);
    if (!revoked) {
      throw new NotFoundError("Không tìm thấy phiên đăng nhập đang hoạt động");
    }
  }
}

export const authService = new AuthService();
