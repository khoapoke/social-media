import type { Request, Response } from "express";
import { adminService, type AdminService } from "./admin.service.js";
import type {
  CreateAnomalyReviewInput,
  ListAdminPostsQuery,
  ListAdminUsersQuery,
  ListAnomaliesQuery,
  ListAuditLogsQuery,
  ListReportsQuery,
  ResolveReportInput,
  SimulateAttackInput,
  UpdatePostStatusInput,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from "./admin.schema.js";

export class AdminController {
  constructor(private readonly service: AdminService = adminService) {}

  overview = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getDashboardOverview();
    res.status(200).json({ success: true, data });
  };

  listUsers = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listUsers(req.query as unknown as ListAdminUsersQuery);
    res.status(200).json({ success: true, data });
  };

  getUserDetail = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getUserDetail(String(req.params.userId));
    res.status(200).json({ success: true, data });
  };

  updateUserStatus = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updateUserStatus(
      req.user!.id,
      String(req.params.userId),
      req.body as UpdateUserStatusInput
    );
    res.status(200).json({
      success: true,
      data,
      message: "Đã cập nhật trạng thái tài khoản",
    });
  };

  forceLogoutUser = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.forceLogoutUser(req.user!.id, String(req.params.userId));
    res.status(200).json({
      success: true,
      data,
      message: "Đã thu hồi toàn bộ phiên đăng nhập của người dùng",
    });
  };

  updateUserRole = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updateUserRole(
      req.user!.id,
      String(req.params.userId),
      req.body as UpdateUserRoleInput
    );
    res.status(200).json({
      success: true,
      data,
      message: "Đã cập nhật vai trò người dùng",
    });
  };

  listPosts = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listPosts(req.query as unknown as ListAdminPostsQuery);
    res.status(200).json({ success: true, data });
  };

  updatePostStatus = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updatePostStatus(
      req.user!.id,
      String(req.params.postId),
      req.body as UpdatePostStatusInput
    );
    res.status(200).json({
      success: true,
      data,
      message: "Đã cập nhật trạng thái bài viết",
    });
  };

  listReports = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listReports(req.query as unknown as ListReportsQuery);
    res.status(200).json({ success: true, data });
  };

  resolveReport = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.resolveReport(
      req.user!.id,
      String(req.params.reportId),
      req.body as ResolveReportInput
    );
    res.status(200).json({
      success: true,
      data,
      message: "Đã xử lý báo cáo vi phạm",
    });
  };

  scanAnomalies = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.scanAnomalies(req.query as unknown as ListAnomaliesQuery);
    res.status(200).json({ success: true, data });
  };

  reviewAnomaly = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.reviewAnomaly(
      req.user!.id,
      String(req.params.userId),
      req.body as CreateAnomalyReviewInput
    );
    res.status(201).json({
      success: true,
      data,
      message: "Đã lưu kết quả thẩm định cảnh báo bất thường",
    });
  };

  simulateAttack = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.simulateAttack(
      req.user!.id,
      req.body as SimulateAttackInput
    );
    res.status(201).json({
      success: true,
      data,
      message: "Đã tạo dữ liệu mô phỏng hành vi bất thường",
    });
  };

  resetSimulation = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.resetSimulation(req.user!.id);
    res.status(200).json({
      success: true,
      data,
      message: "Đã dọn sạch toàn bộ sự kiện mô phỏng",
    });
  };

  listAuditLogs = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listAuditLogs(
      req.query as unknown as ListAuditLogsQuery
    );
    res.status(200).json({ success: true, data });
  };
}

export const adminController = new AdminController();
