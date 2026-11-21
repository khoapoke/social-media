import { http } from "@/shared/api";
import type {
  Neo4jSyncStatusResponse,
  NodeLinkPredictionResponse,
  OfflineAnomaliesResponse,
  ResearchSummaryResponse,
} from "./types";

/** Hợp đồng API: be_docs/api/06-research-bigdata.md */
export const researchApi = {
  getSummary: () => http.get<ResearchSummaryResponse>("/research/summary"),

  getNodeRecommendations: (nodeId: number) =>
    http.get<NodeLinkPredictionResponse>(`/research/link-prediction/node/${nodeId}`),

  getOfflineAnomalies: (params: { page?: number; limit?: number; onlyFlagged?: boolean } = {}) =>
    http.get<OfflineAnomaliesResponse>("/research/anomalies", {
      query: {
        page: params.page ?? 1,
        limit: params.limit ?? 10,
        onlyFlagged: params.onlyFlagged ? "true" : "false",
      },
    }),

  getSyncStatus: () => http.get<Neo4jSyncStatusResponse>("/research/sync-status"),
};
