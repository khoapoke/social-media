import crypto from "node:crypto";
import { runReadQuery, toIsoString, withWriteTransaction } from "../../config/neo4j.js";
import type { ReportReason, ReportTargetType } from "./reports.schema.js";

export interface ReportRecord {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  description: string;
  status: "PENDING" | "RESOLVED" | "DISMISSED";
  createdAt: string;
}

export type CreateReportOutcome =
  | { outcome: "CREATED"; report: ReportRecord }
  | { outcome: "TARGET_NOT_FOUND" }
  | { outcome: "DUPLICATE_PENDING" };

export class ReportsRepository {
  async createReport(params: {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    description: string;
  }): Promise<CreateReportOutcome> {
    return withWriteTransaction(async (tx) => {
      const targetCheckCypher =
        params.targetType === "USER"
          ? `MATCH (t:User { id: $targetId }) RETURN t.id AS id LIMIT 1`
          : `MATCH (t:Post { id: $targetId }) WHERE t.status <> "DELETED" RETURN t.id AS id LIMIT 1`;

      const targetCheck = await tx.run(targetCheckCypher, { targetId: params.targetId });
      if (targetCheck.records.length === 0) {
        return { outcome: "TARGET_NOT_FOUND" };
      }

      const dupCheck = await tx.run(
        `
        MATCH (u:User { id: $reporterId })-[:SUBMITTED]->(r:Report {
          targetType: $targetType,
          targetId: $targetId,
          status: "PENDING"
        })
        RETURN r.id AS id
        LIMIT 1
        `,
        {
          reporterId: params.reporterId,
          targetType: params.targetType,
          targetId: params.targetId,
        }
      );

      if (dupCheck.records.length > 0) {
        return { outcome: "DUPLICATE_PENDING" };
      }

      const reportId = crypto.randomUUID();
      const targetLinkCypher =
        params.targetType === "USER"
          ? `MATCH (target:User { id: $targetId }) CREATE (r)-[:TARGETS_USER]->(target)`
          : `MATCH (target:Post { id: $targetId }) CREATE (r)-[:TARGETS_POST]->(target)`;

      const created = await tx.run(
        `
        MATCH (reporter:User { id: $reporterId })
        CREATE (r:Report {
          id: $reportId,
          targetType: $targetType,
          targetId: $targetId,
          reason: $reason,
          description: $description,
          status: "PENDING",
          resolutionNote: null,
          createdAt: datetime(),
          updatedAt: datetime()
        })
        CREATE (reporter)-[:SUBMITTED]->(r)
        WITH r
        ${targetLinkCypher}
        RETURN r
        `,
        {
          reporterId: params.reporterId,
          reportId,
          targetType: params.targetType,
          targetId: params.targetId,
          reason: params.reason,
          description: params.description,
        }
      );

      const props = (created.records[0]!.get("r") as { properties: Record<string, unknown> })
        .properties;

      return {
        outcome: "CREATED",
        report: {
          id: String(props.id),
          targetType: props.targetType as ReportTargetType,
          targetId: String(props.targetId),
          reason: props.reason as ReportReason,
          description: String(props.description ?? ""),
          status: (props.status as ReportRecord["status"]) ?? "PENDING",
          createdAt: toIsoString(props.createdAt) ?? new Date().toISOString(),
        },
      };
    });
  }

  async listByReporter(reporterId: string): Promise<ReportRecord[]> {
    const result = await runReadQuery(
      `
      MATCH (u:User { id: $reporterId })-[:SUBMITTED]->(r:Report)
      RETURN r
      ORDER BY r.createdAt DESC
      LIMIT 50
      `,
      { reporterId }
    );

    return result.records.map((rec) => {
      const props = (rec.get("r") as { properties: Record<string, unknown> }).properties;
      return {
        id: String(props.id),
        targetType: props.targetType as ReportTargetType,
        targetId: String(props.targetId),
        reason: props.reason as ReportReason,
        description: String(props.description ?? ""),
        status: (props.status as ReportRecord["status"]) ?? "PENDING",
        createdAt: toIsoString(props.createdAt) ?? new Date().toISOString(),
      };
    });
  }
}

export const reportsRepository = new ReportsRepository();
