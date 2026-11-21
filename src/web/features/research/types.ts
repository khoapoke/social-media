export interface MedallionEtlReport {
  dataset: string;
  format: string;
  bronze: { total_raw_rows: number };
  silver: {
    valid_input_rows: number;
    unique_edges: number;
    duplicate_edges_merged: number;
    quarantined_rows: number;
    quarantine_breakdown: Record<string, number>;
    conservation_verified: boolean;
  };
  gold: {
    node_count: number;
    edge_count: number;
    referential_integrity_verified: boolean;
    nodes_sha256: string;
    edges_sha256: string;
  };
}

export interface LinkPredictionMetrics {
  precision_at_5?: number;
  recall_at_5?: number;
  precision_at_10?: number;
  recall_at_10?: number;
  roc_auc?: number;
  average_precision?: number;
}

export interface ResearchSummaryResponse {
  generatedAt: string;
  seed: number;
  datasetId: string;
  datasetLabel: string;
  datasetSource: {
    source_url?: string;
    byte_size?: number;
    line_count?: number;
    raw_sha256?: string;
  } | null;
  engine: string;
  medallionEtl: MedallionEtlReport;
  linkPrediction: {
    model: string;
    modelVersion: string;
    selectedC: number;
    featureNames: string[];
    featureWeights: Record<string, number>;
    splitSummary: Record<string, number>;
    testMetrics: {
      baseline_common_neighbors: LinkPredictionMetrics;
      logistic_regression: LinkPredictionMetrics;
    };
    serving: {
      topK: number;
      sampledNodesCount: number;
      totalRecommendations: number;
      coverageRatio: number;
      availableNodes: number[];
    };
  };
  anomalyDetection: {
    model: string;
    featureNames: string[];
    selectedThreshold: number;
    totalEventsProcessed: number;
    splitSummary: Record<string, number>;
    validationMetrics: Record<string, number>;
    testMetrics: {
      total: number;
      alerts: number;
      tp: number;
      fp: number;
      tn: number;
      fn: number;
      precision: number;
      recall: number;
      f1_score: number;
      fpr: number;
    };
    scenarioBreakdown: Record<string, { total: number; flagged: number }>;
  };
}

export interface NodeRecItem {
  candidate_node: number;
  score: number;
  common_neighbors: number;
  jaccard: number;
  adamic_adar: number;
  resource_allocation: number;
  rank: number;
}

export interface NodeLinkPredictionResponse {
  sourceNode: number;
  model: string;
  selectedC: number;
  recommendations: NodeRecItem[];
}

export interface OfflineAnomalyItem {
  actor_id: string;
  scenario: string;
  true_label: number;
  predicted_anomaly: boolean;
  raw_score: number;
  anomaly_score: number;
  burst_ratio: number;
  login_failed_1h: number;
  friend_req_1h: number;
  post_created_1h: number;
  comment_created_1h: number;
}

export interface OfflineAnomaliesResponse {
  model: string;
  selectedThreshold: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  items: OfflineAnomalyItem[];
}

export interface LiveNeo4jRecommendation {
  source: { id: string; username: string; displayName: string };
  target: { id: string; username: string; displayName: string };
  score: number;
  rank: number;
  modelVersion: string;
  mutualFriendCount: number;
}

export interface LiveNeo4jUserScore {
  id: string;
  username: string;
  displayName: string;
  status: string;
  mlAnomalyScore: number | null;
  mlAnomalyFlag: boolean | null;
  mlScoredAt: string | null;
  friendCount: number;
  postCount: number;
  mlRecCount: number;
}

export interface Neo4jSyncStatusResponse {
  liveNeo4jState: {
    mlRecommendedEdges: number;
    lastRecUpdatedAt: string | null;
    mlScoredUsers: number;
    mlFlaggedUsers: number;
    lastScoredAt: string | null;
  };
  lastBatchReport: {
    mode?: string;
    completed_at?: string;
    snapshot?: {
      user_count?: number;
      edge_count?: number;
      event_count?: number;
    };
    medallion_etl?: MedallionEtlReport;
    link_prediction_summary?: {
      inference_mode?: string;
      trained_on_dataset?: string;
      trained_nodes?: number;
      trained_edges?: number;
      model_version?: string;
      selected_c?: number;
      feature_weights?: Record<string, number>;
      test_metrics?: {
        baseline_common_neighbors: LinkPredictionMetrics;
        logistic_regression: LinkPredictionMetrics;
      } | null;
      total_recommendations?: number;
    } | null;
    write_back?: {
      synced_at?: string;
      ml_recommended_edges_written?: number;
      users_anomaly_scored?: number;
      model_version?: string;
    };
  } | null;
  liveRecommendations: LiveNeo4jRecommendation[];
  liveUserScores: LiveNeo4jUserScore[];
}
