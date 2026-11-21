import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";
import { runReadQuery, toIsoString, toNumber } from "../../config/neo4j.js";
import { NotFoundError } from "../../shared/errors/AppError.js";

export interface ResearchBundle {
  generated_at: string;
  seed: number;
  dataset_id?: string;
  dataset_label?: string;
  dataset_source?: Record<string, unknown>;
  engine: string;
  medallion_etl: Record<string, unknown>;
  link_prediction: {
    model: string;
    model_version?: string;
    selected_c: number;
    feature_names: string[];
    feature_weights: Record<string, number>;
    split_summary: Record<string, number>;
    test_metrics: Record<string, Record<string, number>>;
    serving: {
      top_k: number;
      sampled_nodes_count?: number;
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
        "Chưa có gói dữ liệu nghiên cứu (research-bundle.json). Hãy chạy PySpark pipeline (--mode facebook hoặc --mode synthetic)."
      );
    }

    const availableNodes = Object.keys(
      bundle.link_prediction.serving.recommendations_by_node ?? {}
    )
      .map(Number)
      .sort((a, b) => a - b);

    return {
      generatedAt: bundle.generated_at,
      seed: bundle.seed,
      datasetId: bundle.dataset_id ?? "synthetic_graph",
      datasetLabel: bundle.dataset_label ?? "Synthetic Social Graph",
      datasetSource: bundle.dataset_source ?? null,
      engine: bundle.engine,
      medallionEtl: bundle.medallion_etl,
      linkPrediction: {
        model: bundle.link_prediction.model,
        modelVersion: bundle.link_prediction.model_version ?? "logreg-6feat-v1",
        selectedC: bundle.link_prediction.selected_c,
        featureNames: bundle.link_prediction.feature_names,
        featureWeights: bundle.link_prediction.feature_weights,
        splitSummary: bundle.link_prediction.split_summary,
        testMetrics: bundle.link_prediction.test_metrics,
        serving: {
          topK: bundle.link_prediction.serving.top_k,
          sampledNodesCount:
            bundle.link_prediction.serving.sampled_nodes_count ?? availableNodes.length,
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
    const [syncFile, liveDbRes, liveRecsRes, liveUsersRes] = await Promise.all([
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
      runReadQuery(
        `
        MATCH (u:User)-[r:ML_RECOMMENDED]->(v:User)
        WHERE r.rank <= 5
        RETURN u.id AS sourceId, u.username AS sourceUsername, u.displayName AS sourceDisplayName,
               v.id AS targetId, v.username AS targetUsername, v.displayName AS targetDisplayName,
               r.score AS score, r.rank AS rank, r.modelVersion AS modelVersion,
               COUNT { (u)-[:FRIENDS]-(:User)-[:FRIENDS]-(v) } AS mutualFriendCount
        ORDER BY u.displayName ASC, r.rank ASC
        LIMIT 120
        `
      ),
      runReadQuery(
        `
        MATCH (u:User)
        WHERE u.role <> 'ADMIN'
        RETURN u.id AS id, u.username AS username, u.displayName AS displayName,
               u.status AS status,
               u.mlAnomalyScore AS mlAnomalyScore,
               u.mlAnomalyFlag AS mlAnomalyFlag,
               u.mlScoredAt AS mlScoredAt,
               COUNT { (u)-[:FRIENDS]-(:User) } AS friendCount,
               COUNT { (u)-[:AUTHORED]->(:Post { status: 'ACTIVE' }) } AS postCount,
               COUNT { (u)-[:ML_RECOMMENDED]->(:User) } AS mlRecCount
        ORDER BY coalesce(u.mlAnomalyScore, -1.0) DESC, u.displayName ASC
        `
      ),
    ]);

    const rec = liveDbRes.records[0];

    const liveRecommendations = liveRecsRes.records.map((r) => ({
      source: {
        id: String(r.get("sourceId")),
        username: String(r.get("sourceUsername")),
        displayName: String(r.get("sourceDisplayName")),
      },
      target: {
        id: String(r.get("targetId")),
        username: String(r.get("targetUsername")),
        displayName: String(r.get("targetDisplayName")),
      },
      score: toNumber(r.get("score")),
      rank: toNumber(r.get("rank")),
      modelVersion: String(r.get("modelVersion") ?? ""),
      mutualFriendCount: toNumber(r.get("mutualFriendCount")),
    }));

    const liveUserScores = liveUsersRes.records.map((r) => ({
      id: String(r.get("id")),
      username: String(r.get("username")),
      displayName: String(r.get("displayName")),
      status: String(r.get("status") ?? "ACTIVE"),
      mlAnomalyScore: r.get("mlAnomalyScore") !== null ? toNumber(r.get("mlAnomalyScore")) : null,
      mlAnomalyFlag:
        typeof r.get("mlAnomalyFlag") === "boolean" ? Boolean(r.get("mlAnomalyFlag")) : null,
      mlScoredAt: toIsoString(r.get("mlScoredAt")),
      friendCount: toNumber(r.get("friendCount")),
      postCount: toNumber(r.get("postCount")),
      mlRecCount: toNumber(r.get("mlRecCount")),
    }));

    return {
      liveNeo4jState: {
        mlRecommendedEdges: toNumber(rec?.get("mlRecommendedEdges")),
        lastRecUpdatedAt: toIsoString(rec?.get("lastRecUpdatedAt")),
        mlScoredUsers: toNumber(rec?.get("mlScoredUsers")),
        mlFlaggedUsers: toNumber(rec?.get("mlFlaggedUsers")),
        lastScoredAt: toIsoString(rec?.get("lastScoredAt")),
      },
      lastBatchReport: syncFile,
      liveRecommendations,
      liveUserScores,
    };
  }
}

export const researchService = new ResearchService();
