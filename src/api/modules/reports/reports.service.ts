import { BadRequestError, ConflictError, NotFoundError } from "../../shared/errors/AppError.js";
import { reportsRepository, type ReportsRepository } from "./reports.repository.js";
import type { CreateReportInput } from "./reports.schema.js";

export class ReportsService {
  constructor(private readonly repo: ReportsRepository = reportsRepository) {}

  async createReport(reporterId: string, input: CreateReportInput) {
    if (input.targetType === "USER" && input.targetId === reporterId) {
      throw new BadRequestError("Không thể tự báo cáo chính mình");
    }

    const res = await this.repo.createReport({
      reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      description: input.description,
    });

    if (res.outcome === "TARGET_NOT_FOUND") {
      throw new NotFoundError("Không tìm thấy đối tượng cần báo cáo");
    }
    if (res.outcome === "DUPLICATE_PENDING") {
      throw new ConflictError("Bạn đã gửi báo cáo cho đối tượng này và đang chờ xử lý");
    }
    return res.report;
  }

  async listMyReports(reporterId: string) {
    return this.repo.listByReporter(reporterId);
  }
}

export const reportsService = new ReportsService();
