# 06. Research & PySpark Big Data API (`/api/v1/research`)

Các endpoint này đọc gói kết quả xuất từ phân hệ PySpark (`analytics/data/output/research-bundle.json` & `neo4j-sync-status.json`) và trạng thái ML thực tế trên Neo4j.

> Để cập nhật dữ liệu mới nhất trước khi gọi API:
> ```powershell
> npm run analytics:synthetic   # Chạy benchmark Medallion ETL + Logistic Regression + Isolation Forest
> npm run analytics:sync        # Xuất Neo4j -> PySpark -> Ghi ngược :ML_RECOMMENDED & mlAnomalyScore
> ```

---

### 1. `GET /api/v1/research/summary` *(Mọi tài khoản đã đăng nhập)*
Lấy báo cáo tổng hợp gồm: kết quả **Medallion ETL (Bronze/Silver+Quarantine/Gold Parquet)**, bảng so sánh **Common Neighbors vs Logistic Regression**, kết quả **Isolation Forest**, và lần đồng bộ Neo4j gần nhất.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "generatedAt": "2026-11-20T07:14:25.000Z",
    "seed": 42,
    "engine": "Apache Spark (PySpark) + Apache Parquet (Snappy) + Scikit-learn",
    "medallionEtl": {
      "dataset": "synthetic_graph",
      "format": "Apache Parquet (Snappy)",
      "bronze": { "total_raw_rows": 140 },
      "silver": {
        "valid_input_rows": 134,
        "unique_edges": 132,
        "duplicate_edges_merged": 2,
        "quarantined_rows": 6,
        "quarantine_breakdown": {
          "COMMENT_LINE": 1,
          "EMPTY_LINE": 1,
          "SELF_LOOP": 1,
          "NON_INTEGER_NODE_ID": 2,
          "INVALID_COLUMN_COUNT": 1
        },
        "conservation_verified": true
      },
      "gold": {
        "node_count": 48,
        "edge_count": 132,
        "referential_integrity_verified": true,
        "nodes_sha256": "...",
        "edges_sha256": "..."
      }
    },
    "linkPrediction": {
      "model": "LogisticRegression (L2)",
      "selectedC": 1.0,
      "featureNames": [
        "common_neighbors",
        "jaccard",
        "adamic_adar",
        "resource_allocation",
        "sum_degrees",
        "prod_degrees"
      ],
      "featureWeights": {
        "common_neighbors": 0.41,
        "jaccard": 0.62,
        "adamic_adar": 0.55,
        "resource_allocation": 0.48,
        "sum_degrees": -0.15,
        "prod_degrees": -0.22
      },
      "testMetrics": {
        "baseline_common_neighbors": {
          "precision_at_5": 0.1909,
          "recall_at_5": 0.75,
          "precision_at_10": 0.1091,
          "recall_at_10": 0.8864,
          "roc_auc": 0.7757,
          "average_precision": 0.0977
        },
        "logistic_regression": {
          "precision_at_5": 0.1818,
          "recall_at_5": 0.7273,
          "precision_at_10": 0.1091,
          "recall_at_10": 0.8864,
          "roc_auc": 0.8043,
          "average_precision": 0.1094
        }
      },
      "serving": {
        "topK": 10,
        "totalRecommendations": 480,
        "coverageRatio": 1.0,
        "availableNodes": [0, 1, 2, "..."]
      }
    },
    "anomalyDetection": {
      "model": "IsolationForest (n_estimators=200)",
      "selectedThreshold": 0.112,
      "totalEventsProcessed": 1700,
      "testMetrics": {
        "total": 64,
        "alerts": 44,
        "tp": 38,
        "fp": 6,
        "tn": 20,
        "fn": 0,
        "precision": 0.8636,
        "recall": 1.0,
        "f1_score": 0.9268,
        "fpr": 0.2308
      },
      "scenarioBreakdown": {
        "BRUTE_FORCE": { "total": 10, "flagged": 10 },
        "FRIEND_SPAM": { "total": 10, "flagged": 10 },
        "CONTENT_SPAM": { "total": 9, "flagged": 9 },
        "BURST_INTERACTION": { "total": 9, "flagged": 9 }
      }
    },
    "latestNeo4jSync": { "...": "Thông tin lần đồng bộ Neo4j gần nhất" }
  }
}
```

---

### 2. `GET /api/v1/research/link-prediction/node/:nodeId` *(Mọi tài khoản đã đăng nhập)*
Lấy Top-10 ứng viên gợi ý liên kết của mô hình Logistic Regression cho một nút nguồn `nodeId` (số nguyên từ `0` đến `47`) trên đồ thị tổng hợp.

**Ví dụ:** `GET /api/v1/research/link-prediction/node/0`

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "sourceNode": 0,
    "model": "LogisticRegression (L2)",
    "selectedC": 1.0,
    "recommendations": [
      {
        "candidate_node": 9,
        "score": 0.8921,
        "common_neighbors": 4,
        "jaccard": 0.3636,
        "adamic_adar": 2.4112,
        "resource_allocation": 0.7833,
        "rank": 1
      }
    ]
  }
}
```

---

### 3. `GET /api/v1/research/anomalies?page=1&limit=20&onlyFlagged=false` *(Chỉ `ADMIN`)*
Xem bảng phân trang danh sách 64 tác nhân kiểm thử ngoại tuyến của mô hình Isolation Forest (kèm điểm bất thường, `burst_ratio`, các chỉ số 1h và nhãn đúng/dự đoán).

**Query Params:**
- `page` (default `1`)
- `limit` (1–100, default `20`)
- `onlyFlagged`: `"true"` hoặc `"false"` (default `"false"`)

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "model": "IsolationForest (n_estimators=200)",
    "selectedThreshold": 0.112,
    "testMetrics": {
      "total": 64,
      "tp": 38,
      "fp": 6,
      "tn": 20,
      "fn": 0,
      "precision": 0.8636,
      "recall": 1.0,
      "f1_score": 0.9268,
      "fpr": 0.2308
    },
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 64,
      "totalPages": 4
    },
    "items": [
      {
        "actor_id": "actor_0202",
        "scenario": "CONTENT_SPAM",
        "true_label": 1,
        "predicted_anomaly": true,
        "raw_score": 0.2412,
        "anomaly_score": 0.6263,
        "burst_ratio": 25.0,
        "login_failed_1h": 0,
        "friend_req_1h": 0,
        "post_created_1h": 8,
        "comment_created_1h": 17
      }
    ]
  }
}
```

---

### 4. `GET /api/v1/research/sync-status` *(Chỉ `ADMIN`)*
Kiểm tra trực tiếp trạng thái đồng bộ dữ liệu ML trên Neo4j thật (`liveNeo4jState`) kèm báo cáo lần chạy batch `--mode neo4j-sync` gần nhất.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "liveNeo4jState": {
      "mlRecommendedEdges": 160,
      "lastRecUpdatedAt": "2026-11-20T07:14:33.883262000Z",
      "mlScoredUsers": 17,
      "mlFlaggedUsers": 0,
      "lastScoredAt": "2026-11-20T07:14:33.883262000Z"
    },
    "lastBatchReport": {
      "mode": "neo4j-sync",
      "completed_at": "2026-11-20T07:14:33.900Z",
      "snapshot": {
        "user_count": 17,
        "edge_count": 24,
        "event_count": 0
      },
      "write_back": {
        "ml_recommended_edges_written": 160,
        "users_anomaly_scored": 17,
        "model_version": "logreg-6feat-v1"
      }
    }
  }
}
```
