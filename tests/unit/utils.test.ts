import { describe, expect, it } from "vitest";
import {
  hashToken,
  parseDurationToMs,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "../../src/api/config/jwt.js";
import { buildUserSearchText, normalizeVietnamese } from "../../src/api/shared/utils/normalize.js";
import { hashPassword, verifyPassword } from "../../src/api/shared/utils/password.js";

describe("Core utilities (Phase 1)", () => {
  it("normalizes Vietnamese diacritics including đ/Đ and extra spaces", () => {
    expect(normalizeVietnamese("  Nguyễn   Đức   Ánh  ")).toBe("nguyen duc anh");
    expect(normalizeVietnamese("Đặng Thảo Vy")).toBe("dang thao vy");
    expect(buildUserSearchText("Lê Linh Chi", "linhchi")).toBe("le linh chi linhchi");
  });

  it("hashes and verifies passwords with Argon2id", async () => {
    const hash = await hashPassword("Secret@12345");
    expect(hash).toContain("$argon2id$");
    expect(await verifyPassword(hash, "Secret@12345")).toBe(true);
    expect(await verifyPassword(hash, "WrongPassword")).toBe(false);
  });

  it("signs, verifies, and hashes JWT access/refresh tokens", () => {
    const access = signAccessToken({
      sub: "user-1",
      email: "user@example.com",
      username: "user1",
      role: "USER",
      sessionId: "sess-1",
    });
    const decodedAccess = verifyAccessToken(access);
    expect(decodedAccess.sub).toBe("user-1");
    expect(decodedAccess.role).toBe("USER");
    expect(decodedAccess.type).toBe("access");

    const refresh = signRefreshToken({ sub: "user-1", sessionId: "sess-1" });
    const decodedRefresh = verifyRefreshToken(refresh);
    expect(decodedRefresh.sub).toBe("user-1");
    expect(decodedRefresh.sessionId).toBe("sess-1");
    expect(decodedRefresh.type).toBe("refresh");

    expect(hashToken(refresh)).toHaveLength(64);
    expect(parseDurationToMs("15m", 0)).toBe(15 * 60 * 1000);
    expect(parseDurationToMs("7d", 0)).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
