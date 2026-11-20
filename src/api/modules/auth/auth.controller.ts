import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env.js";
import { parseDurationToMs } from "../../config/jwt.js";
import { UnauthorizedError } from "../../shared/errors/AppError.js";
import { authService, type AuthService } from "./auth.service.js";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "./auth.schema.js";

function getClientMeta(req: Request) {
  return {
    ipAddress: req.ip ?? req.socket.remoteAddress ?? null,
    userAgent: req.get("user-agent") ?? null,
  };
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const baseOptions: CookieOptions = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SECURE ? "none" : "lax",
    path: "/",
  };

  const accessMaxAge = parseDurationToMs(env.JWT_ACCESS_EXPIRES_IN, 15 * 60 * 1000);
  const refreshMaxAge = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);

  res.cookie("accessToken", accessToken, { ...baseOptions, maxAge: accessMaxAge });
  res.cookie("refreshToken", refreshToken, { ...baseOptions, maxAge: refreshMaxAge });
}

function clearAuthCookies(res: Response): void {
  const baseOptions: CookieOptions = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SECURE ? "none" : "lax",
    path: "/",
  };
  res.clearCookie("accessToken", baseOptions);
  res.clearCookie("refreshToken", baseOptions);
}

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.register(req.body as RegisterInput, getClientMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);

    res.status(201).json({
      success: true,
      data: result,
    });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.login(req.body as LoginInput, getClientMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);

    res.status(200).json({
      success: true,
      data: result,
    });
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const token =
      (req.body as { refreshToken?: string } | undefined)?.refreshToken ??
      (req.cookies?.refreshToken as string | undefined);

    if (!token) {
      throw new UnauthorizedError("Thiếu refresh token");
    }

    const result = await this.service.refresh(token);
    setAuthCookies(res, result.accessToken, result.refreshToken);

    res.status(200).json({
      success: true,
      data: result,
    });
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;
    await this.service.logout(user.id, user.sessionId, getClientMeta(req));
    clearAuthCookies(res);

    res.status(200).json({
      success: true,
      message: "Đăng xuất thành công",
    });
  };

  logoutAll = async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;
    const revokedCount = await this.service.logoutAll(user.id, getClientMeta(req));
    clearAuthCookies(res);

    res.status(200).json({
      success: true,
      data: { revokedCount },
      message: "Đã đăng xuất khỏi tất cả thiết bị",
    });
  };

  me = async (req: Request, res: Response): Promise<void> => {
    const user = await this.service.getMe(req.user!.id);
    res.status(200).json({
      success: true,
      data: user,
    });
  };

  changePassword = async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;
    await this.service.changePassword(
      user.id,
      user.sessionId,
      req.body as ChangePasswordInput
    );
    res.status(200).json({
      success: true,
      message: "Đổi mật khẩu thành công. Các phiên đăng nhập khác đã bị thu hồi.",
    });
  };

  listSessions = async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;
    const sessions = await this.service.listSessions(user.id, user.sessionId);
    res.status(200).json({
      success: true,
      data: sessions,
    });
  };

  revokeSession = async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;
    const sessionId = String(req.params.sessionId);
    await this.service.revokeSessionById(user.id, sessionId);

    if (sessionId === user.sessionId) {
      clearAuthCookies(res);
    }

    res.status(200).json({
      success: true,
      message: "Đã thu hồi phiên đăng nhập",
    });
  };
}

export const authController = new AuthController();
