import type { Request, Response } from "express";
import { usersService, type UsersService } from "./users.service.js";
import type {
  SearchUsersQuery,
  SecurityLogsQuery,
  UpdateProfileInput,
} from "./users.schema.js";

export class UsersController {
  constructor(private readonly service: UsersService = usersService) {}

  search = async (req: Request, res: Response): Promise<void> => {
    const users = await this.service.searchUsers(
      req.user!.id,
      req.query as unknown as SearchUsersQuery
    );
    res.status(200).json({
      success: true,
      data: users,
    });
  };

  getProfile = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.service.getProfile(req.user!.id, String(req.params.userId));
    res.status(200).json({
      success: true,
      data: profile,
    });
  };

  updateMyProfile = async (req: Request, res: Response): Promise<void> => {
    const updated = await this.service.updateMyProfile(
      req.user!.id,
      req.body as UpdateProfileInput
    );
    res.status(200).json({
      success: true,
      data: updated,
    });
  };

  blockUser = async (req: Request, res: Response): Promise<void> => {
    await this.service.blockUser(req.user!.id, String(req.params.userId));
    res.status(200).json({
      success: true,
      message: "Đã chặn người dùng",
    });
  };

  unblockUser = async (req: Request, res: Response): Promise<void> => {
    await this.service.unblockUser(req.user!.id, String(req.params.userId));
    res.status(200).json({
      success: true,
      message: "Đã bỏ chặn người dùng",
    });
  };

  listBlockedUsers = async (req: Request, res: Response): Promise<void> => {
    const blocked = await this.service.listBlockedUsers(req.user!.id);
    res.status(200).json({
      success: true,
      data: blocked,
    });
  };

  getSecurityLogs = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getMySecurityLogs(
      req.user!.id,
      req.query as unknown as SecurityLogsQuery
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  };
}

export const usersController = new UsersController();
