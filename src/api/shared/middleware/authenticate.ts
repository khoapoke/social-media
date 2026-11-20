import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken, type UserRole } from "../../config/jwt.js";
import { authRepository, type AuthRepository } from "../../modules/auth/auth.repository.js";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError.js";

function extractAccessToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }

  const cookieToken = req.cookies?.accessToken as string | undefined;
  if (cookieToken && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  return null;
}

export function createAuthenticateMiddleware(repo: AuthRepository = authRepository) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractAccessToken(req);
      if (!token) {
        throw new UnauthorizedError("Thiếu token xác thực");
      }

      let payload;
      try {
        payload = verifyAccessToken(token);
      } catch {
        throw new UnauthorizedError("Access token không hợp lệ hoặc đã hết hạn");
      }

      const activeState = await repo.findActiveSessionWithUser(payload.sub, payload.sessionId);
      if (!activeState) {
        throw new UnauthorizedError("Phiên đăng nhập không tồn tại hoặc đã bị thu hồi");
      }

      if (activeState.user.status === "BANNED") {
        throw new ForbiddenError("Tài khoản của bạn đã bị khóa vĩnh viễn");
      }

      if (activeState.user.status === "SUSPENDED") {
        const until = activeState.user.suspendedUntil;
        if (!until || new Date(until).getTime() > Date.now()) {
          throw new ForbiddenError("Tài khoản của bạn đang bị tạm đình chỉ");
        }
      }

      req.user = {
        id: activeState.user.id,
        email: activeState.user.email,
        username: activeState.user.username,
        role: activeState.user.role,
        status: activeState.user.status,
        sessionId: payload.sessionId,
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}

export const authenticate = createAuthenticateMiddleware();

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError("Chỉ quản trị viên mới có quyền truy cập khu vực này"));
      return;
    }

    next();
  };
}
