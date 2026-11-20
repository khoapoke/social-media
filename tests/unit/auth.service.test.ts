import { describe, expect, it, vi } from "vitest";
import { hashToken, signRefreshToken } from "../../src/api/config/jwt.js";
import type { AuthRepository, SessionRecord, UserAuthRecord } from "../../src/api/modules/auth/auth.repository.js";
import { AuthService } from "../../src/api/modules/auth/auth.service.js";
import { ConflictError, ForbiddenError, UnauthorizedError } from "../../src/api/shared/errors/AppError.js";
import { hashPassword } from "../../src/api/shared/utils/password.js";

function createMockUser(overrides: Partial<UserAuthRecord> = {}): UserAuthRecord {
  return {
    id: "00000000-0000-4000-8000-000000000101",
    email: "minhan@weylume.local",
    username: "minhan",
    passwordHash: "",
    displayName: "Nguyễn Minh An",
    bio: "",
    avatarUrl: null,
    interests: [],
    role: "USER",
    status: "ACTIVE",
    suspendedUntil: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function createMockRepo(overrides: Partial<AuthRepository> = {}): AuthRepository {
  return {
    findByEmailOrUsername: vi.fn(),
    existsByEmailOrUsername: vi.fn(),
    findById: vi.fn(),
    createUserWithEvent: vi.fn(),
    createSession: vi.fn(),
    findActiveSessionWithUser: vi.fn(),
    rotateSessionToken: vi.fn(),
    revokeSession: vi.fn(),
    revokeAllSessions: vi.fn(),
    listActiveSessions: vi.fn(),
    updatePassword: vi.fn(),
    logAuthEvent: vi.fn(),
    ...overrides,
  } as unknown as AuthRepository;
}

describe("AuthService", () => {
  const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };

  it("rejects duplicate email during registration", async () => {
    const repo = createMockRepo({
      existsByEmailOrUsername: vi.fn().mockResolvedValue({
        emailTaken: true,
        usernameTaken: false,
      }),
    });
    const service = new AuthService(repo);

    await expect(
      service.register(
        {
          email: "minhan@weylume.local",
          username: "minhan2",
          password: "Password@123",
          displayName: "Minh An",
        },
        meta
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("logs LOGIN_FAILED event when password is wrong", async () => {
    const passwordHash = await hashPassword("CorrectPass@123");
    const user = createMockUser({ passwordHash });
    const logAuthEvent = vi.fn().mockResolvedValue(undefined);
    const repo = createMockRepo({
      findByEmailOrUsername: vi.fn().mockResolvedValue(user),
      logAuthEvent,
    });
    const service = new AuthService(repo);

    await expect(
      service.login({ identifier: "minhan", password: "WrongPassword" }, meta)
    ).rejects.toBeInstanceOf(UnauthorizedError);

    expect(logAuthEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: user.id,
        eventType: "LOGIN_FAILED",
      })
    );
  });

  it("blocks BANNED account from logging in", async () => {
    const passwordHash = await hashPassword("CorrectPass@123");
    const user = createMockUser({ passwordHash, status: "BANNED" });
    const repo = createMockRepo({
      findByEmailOrUsername: vi.fn().mockResolvedValue(user),
    });
    const service = new AuthService(repo);

    await expect(
      service.login({ identifier: "minhan", password: "CorrectPass@123" }, meta)
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("revokes session when refresh token reuse is detected", async () => {
    const user = createMockUser();
    const sessionId = "00000000-0000-4000-8000-000000000999";
    const staleToken = signRefreshToken({ sub: user.id, sessionId });
    const session: SessionRecord = {
      id: sessionId,
      refreshTokenHash: hashToken("different-active-token"),
      userAgent: "vitest",
      ipAddress: "127.0.0.1",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      createdAt: new Date().toISOString(),
    };

    const revokeSession = vi.fn().mockResolvedValue(true);
    const repo = createMockRepo({
      findActiveSessionWithUser: vi.fn().mockResolvedValue({ user, session }),
      revokeSession,
    });
    const service = new AuthService(repo);

    await expect(service.refresh(staleToken)).rejects.toBeInstanceOf(UnauthorizedError);
    expect(revokeSession).toHaveBeenCalledWith(user.id, sessionId);
  });
});
