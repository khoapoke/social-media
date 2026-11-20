import { env } from "../../config/env.js";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../shared/errors/AppError.js";
import { normalizeVietnamese } from "../../shared/utils/normalize.js";
import { adminRepository, type AdminRepository } from "./admin.repository.js";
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

export class AdminService {
  constructor(private readonly repo: AdminRepository = adminRepository) {}

  async getDashboardOverview() {
    const [counters, anomalyItems] = await Promise.all([
      this.repo.getSystemCounters(),
      this.repo.scanAccountAnomalies(),
    ]);

    const highRiskCount = anomalyItems.filter(
      (i) => i.evaluation.riskLevel === "HIGH_RISK"
    ).length;
    const suspiciousCount = anomalyItems.filter(
      (i) => i.evaluation.riskLevel === "SUSPICIOUS"
    ).length;
    const normalCount = anomalyItems.filter((i) => i.evaluation.riskLevel === "NORMAL").length;

    return {
      counters,
      anomalySummary: {
        scannedAccounts: anomalyItems.length,
        highRiskCount,
        suspiciousCount,
        normalCount,
        topFlagged: anomalyItems
          .filter((i) => i.evaluation.riskLevel !== "NORMAL")
          .slice(0, 5),
      },
      scannedAt: new Date().toISOString(),
    };
  }

  async listUsers(query: ListAdminUsersQuery) {
    return this.repo.listUsers({
      normalizedQuery: normalizeVietnamese(query.q),
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
      limit: query.limit,
      offset: query.offset,
    });
  }

  async getUserDetail(userId: string) {
    const detail = await this.repo.getUserDetail(userId);
    if (!detail) throw new NotFoundError("Không tìm thấy tài khoản người dùng");
    return detail;
  }

  async updateUserStatus(adminId: string, targetUserId: string, input: UpdateUserStatusInput) {
    if (adminId === targetUserId && input.status !== "ACTIVE") {
      throw new BadRequestError("Quản trị viên không thể tự khóa chính mình");
    }

    const suspendedUntil =
      input.status === "SUSPENDED"
        ? new Date(Date.now() + (input.suspendHours ?? 24) * 60 * 60 * 1000).toISOString()
        : null;

    const ok = await this.repo.updateUserStatus({
      adminId,
      targetUserId,
      status: input.status,
      suspendedUntil,
      reason: input.reason,
    });

    if (!ok) throw new NotFoundError("Không tìm thấy tài khoản người dùng");
    return { userId: targetUserId, status: input.status, suspendedUntil };
  }

  async forceLogoutUser(adminId: string, targetUserId: string, reason = "Quản trị viên ép đăng xuất") {
    const revokedCount = await this.repo.forceLogoutUser(adminId, targetUserId, reason);
    if (revokedCount === null) throw new NotFoundError("Không tìm thấy tài khoản người dùng");
    return { userId: targetUserId, revokedCount };
  }

  async updateUserRole(adminId: string, targetUserId: string, input: UpdateUserRoleInput) {
    if (adminId === targetUserId && input.role !== "ADMIN") {
      throw new BadRequestError("Không thể tự hạ quyền quản trị của chính mình");
    }

    const ok = await this.repo.updateUserRole({
      adminId,
      targetUserId,
      role: input.role,
      reason: input.reason,
    });
    if (!ok) throw new NotFoundError("Không tìm thấy tài khoản người dùng");
    return { userId: targetUserId, role: input.role };
  }

  async listPosts(query: ListAdminPostsQuery) {
    return this.repo.listPosts({
      q: query.q,
      ...(query.status ? { status: query.status } : {}),
      onlyReported: query.onlyReported,
      limit: query.limit,
      offset: query.offset,
    });
  }

  async updatePostStatus(adminId: string, postId: string, input: UpdatePostStatusInput) {
    const ok = await this.repo.updatePostStatus({
      adminId,
      postId,
      status: input.status,
      reason: input.reason,
    });
    if (!ok) throw new NotFoundError("Không tìm thấy bài viết");
    return { postId, status: input.status };
  }

  async listReports(query: ListReportsQuery) {
    return this.repo.listReports({
      ...(query.status ? { status: query.status } : {}),
      ...(query.targetType ? { targetType: query.targetType } : {}),
      limit: query.limit,
      offset: query.offset,
    });
  }

  async resolveReport(adminId: string, reportId: string, input: ResolveReportInput) {
    const ok = await this.repo.resolveReport({
      adminId,
      reportId,
      status: input.status,
      resolutionNote: input.resolutionNote,
      hideTargetPost: input.hideTargetPost,
    });
    if (!ok) throw new NotFoundError("Không tìm thấy báo cáo vi phạm");
    return { reportId, status: input.status };
  }

  async scanAnomalies(query: ListAnomaliesQuery) {
    const allItems = await this.repo.scanAccountAnomalies();

    const filtered = allItems.filter((item) => {
      if (query.filter === "high_risk") return item.evaluation.riskLevel === "HIGH_RISK";
      if (query.filter === "flagged") return item.evaluation.riskLevel !== "NORMAL";
      return true;
    });

    return {
      summary: {
        scannedAccounts: allItems.length,
        highRiskCount: allItems.filter((i) => i.evaluation.riskLevel === "HIGH_RISK").length,
        suspiciousCount: allItems.filter((i) => i.evaluation.riskLevel === "SUSPICIOUS").length,
        normalCount: allItems.filter((i) => i.evaluation.riskLevel === "NORMAL").length,
      },
      items: filtered.slice(0, query.limit),
      scannedAt: new Date().toISOString(),
    };
  }

  async reviewAnomaly(adminId: string, targetUserId: string, input: CreateAnomalyReviewInput) {
    if (adminId === targetUserId && input.action !== "NONE") {
      throw new BadRequestError("Không thể thực hiện khóa tài khoản của chính mình");
    }

    const res = await this.repo.createAnomalyReview({
      adminId,
      targetUserId,
      verdict: input.verdict,
      note: input.note,
      action: input.action,
    });
    if (!res) throw new NotFoundError("Không tìm thấy tài khoản cần thẩm định");
    return { ...res, userId: targetUserId, verdict: input.verdict, action: input.action };
  }

  async simulateAttack(adminId: string, input: SimulateAttackInput) {
    if (env.NODE_ENV === "production") {
      throw new ForbiddenError("Demo Simulator bị vô hiệu hóa ở môi trường production");
    }
    const created = await this.repo.simulateAttackEvents(adminId, input);
    if (created === null) {
      throw new NotFoundError("Không tìm thấy tài khoản mục tiêu để mô phỏng");
    }
    return {
      userId: input.userId,
      scenario: input.scenario,
      injectedEvents: created,
    };
  }

  async resetSimulation(adminId: string) {
    if (env.NODE_ENV === "production") {
      throw new ForbiddenError("Demo Simulator bị vô hiệu hóa ở môi trường production");
    }
    const deletedEvents = await this.repo.resetSimulatedEvents(adminId);
    return { deletedEvents };
  }

  async listAuditLogs(query: ListAuditLogsQuery) {
    return this.repo.listAuditLogs(query.limit, query.offset);
  }
}

export const adminService = new AdminService();
