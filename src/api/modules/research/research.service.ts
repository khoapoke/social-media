import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";
import { runReadQuery, toIsoString, toNumber } from "../../config/neo4j.js";
import { NotFoundError } from "../../shared/errors/AppError.js";

export interface ResearchBundle {
  generated_at: string;
  seed: number;
  engine: string;
  medallion_etl: Record<string, unknown>;
  link_prediction: {
    model: string;
    selected_c: number;
    feature_names: string[];
    feature_weights: Record<string, number>;
    split_summary: Record<string, number>;
    test_metrics: Record<string, Record<string, number>>;
    serving: {
      top_k: number;
      total_recommendations: number;
      coverage_ratio: number;
      recommendations_by_node: Record<string, Array<Record<string, unknown>>>;
    };
  };
  anomaly_detection: {
    model: string;
    feature_names: string[];
    selected_threshold: number;
    total_events_processed: number;
    split_summary: Record<string, number>;
    validation_metrics: Record<string, number>;
    test_metrics: Record<string, number>;
    scenario_breakdown: Record<string, { total: number; flagged: number }>;
    test_predictions: Array<Record<string, unknown>>;
  };
}

export class ResearchService {
  constructor(
    private readonly outputDir: string = path.resolve(process.cwd(), env.ANALYTICS_OUTPUT_DIR)
  ) {}

  private async readJsonFile<T>(filename: string): Promise<T | null> {
    const filePath = path.join(this.outputDir, filename);
    try {
      const content = await fs.readFile(filePath, "utf-8");
      return JSON.parse(content) as T;
    } catch {
      return null;
    }
  }

  async getSummary() {
    const [bundle, syncStatus] = await Promise.all([
      this.readJsonFile<ResearchBundle>("research-bundle.json"),
      this.readJsonFile<Record<string, unknown>>("neo4j-sync-status.json"),
    ]);

    if (!bundle) {
      throw new NotFoundError(
        "Chưa có gói dữ liệu nghiên cứu (research-bundle.json). Hãy chạy PySpark pipeline (--mode synthetic)."
      );
    }

    const availableNodes = Object.keys(
      bundle.link_prediction.serving.recommendations_by_node ?? {}
    ).map(Number);

    return {
      generatedAt: bundle.generated_at,
      seed: bundle.seed,
      engine: bundle.engine,
      medallionEtl: bundle.medallion_etl,
      linkPrediction: {
        model: bundle.link_prediction.model,
        selectedC: bundle.link_prediction.selected_c,
        featureNames: bundle.link_prediction.feature_names,
        featureWeights: bundle.link_prediction.feature_weights,
        splitSummary: bundle.link_prediction.split_summary,
        testMetrics: bundle.link_prediction.test_metrics,
        serving: {
          topK: bundle.link_prediction.serving.top_k,
          totalRecommendations: bundle.link_prediction.serving.total_recommendations,
          coverageRatio: bundle.link_prediction.serving.coverage_ratio,
          availableNodes,
        },
      },
      anomalyDetection: {
        model: bundle.anomaly_detection.model,
        featureNames: bundle.anomaly_detection.feature_names,
        selectedThreshold: bundle.anomaly_detection.selected_threshold,
        totalEventsProcessed: bundle.anomaly_detection.total_events_processed,
        splitSummary: bundle.anomaly_detection.split_summary,
        validationMetrics: bundle.anomaly_detection.validation_metrics,
        testMetrics: bundle.anomaly_detection.test_metrics,
        scenarioBreakdown: bundle.anomaly_detection.scenario_breakdown,
      },
      latestNeo4jSync: syncStatus,
    };
  }

  async getLinkPredictionForNode(nodeId: string) {
    const bundle = await this.readJsonFile<ResearchBundle>("research-bundle.json");
    if (!bundle) {
      throw new NotFoundError("Chưa có dữ liệu mô hình dự đoán liên kết");
    }

    const recs = bundle.link_prediction.serving.recommendations_by_node[nodeId];
    if (!recs) {
      throw new NotFoundError(`Không tìm thấy nút đồ thị ${nodeId} trong gói nghiên cứu`);
    }

    return {
      sourceNode: Number(nodeId),
      model: bundle.link_prediction.model,
      selectedC: bundle.link_prediction.selected_c,
      recommendations: recs,
    };
  }

  async getOfflineAnomalyAlerts(page = 1, limit = 20, onlyFlagged = false) {
    const bundle = await this.readJsonFile<ResearchBundle>("research-bundle.json");
    if (!bundle) {
      throw new NotFoundError("Chưa có dữ liệu mô hình phát hiện bất thường");
    }

    const all = bundle.anomaly_detection.test_predictions ?? [];
    const filtered = onlyFlagged ? all.filter((item) => Boolean(item.predicted_anomaly)) : all;
    const total = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return {
      model: bundle.anomaly_detection.model,
      selectedThreshold: bundle.anomaly_detection.selected_threshold,
      testMetrics: bundle.anomaly_detection.test_metrics,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      items,
    };
  }

  async getNeo4jSyncStatus() {
    const [syncFile, liveDbRes] = await Promise.all([
      this.readJsonFile<Record<string, unknown>>("neo4j-sync-status.json"),
      runReadQuery(
        `
        CALL () {
          MATCH ()-[r:ML_RECOMMENDED]->()
          RETURN count(r) AS mlRecommendedEdges, max(r.updatedAt) AS lastRecUpdatedAt
        }
        CALL () {
          MATCH (u:User)
          WHERE u.mlScoredAt IS NOT NULL
          RETURN count(u) AS mlScoredUsers,
                 count(CASE WHEN u.mlAnomalyFlag = true THEN 1 END) AS mlFlaggedUsers,
                 max(u.mlScoredAt) AS lastScoredAt
        }
        RETURN mlRecommendedEdges, lastRecUpdatedAt, mlScoredUsers, mlFlaggedUsers, lastScoredAt
        `
      ),
    ]);

    const rec = liveDbRes.records[0];
    return {
      liveNeo4jState: {
        mlRecommendedEdges: toNumber(rec?.get("mlRecommendedEdges")),
        lastRecUpdatedAt: toIsoString(rec?.get("lastRecUpdatedAt")),
        mlScoredUsers: toNumber(rec?.get("mlScoredUsers")),
        mlFlaggedUsers: toNumber(rec?.get("mlFlaggedUsers")),
        lastScoredAt: toIsoString(rec?.get("lastScoredAt")),
      },
      lastBatchReport: syncFile,
    };
  }
}

export const researchService = new ResearchService();
