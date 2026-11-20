import type { Request, Response } from "express";
import { reportsService, type ReportsService } from "./reports.service.js";
import type { CreateReportInput } from "./reports.schema.js";

export class ReportsController {
  constructor(private readonly service: ReportsService = reportsService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const report = await this.service.createReport(
      req.user!.id,
      req.body as CreateReportInput
    );
    res.status(201).json({
      success: true,
      data: report,
      message: "Đã gửi báo cáo tới quản trị viên",
    });
  };

  listMine = async (req: Request, res: Response): Promise<void> => {
    const reports = await this.service.listMyReports(req.user!.id);
    res.status(200).json({ success: true, data: reports });
  };
}

export const reportsController = new ReportsController();
