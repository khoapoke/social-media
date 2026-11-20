from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from src.features.anomaly_features import ANOMALY_FEATURE_NAMES


def _binary_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, Any]:
    tp = int(np.sum((y_true == 1) & (y_pred == 1)))
    fp = int(np.sum((y_true == 0) & (y_pred == 1)))
    tn = int(np.sum((y_true == 0) & (y_pred == 0)))
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))

    precision = tp / float(tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / float(tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (
        2.0 * precision * recall / (precision + recall)
        if (precision + recall) > 0
        else 0.0
    )
    fpr = fp / float(fp + tn) if (fp + tn) > 0 else 0.0

    return {
        "total": int(len(y_true)),
        "alerts": int(tp + fp),
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1_score": round(f1, 4),
        "fpr": round(fpr, 4),
    }


def _normalize_scores_to_01(raw_anomaly_scores: np.ndarray, threshold: float) -> np.ndarray:
    """Chuyển đổi raw score (-decision_function) về thang [0, 1] thân thiện với dashboard."""
    shifted = (raw_anomaly_scores - threshold) * 4.0
    probs = 1.0 / (1.0 + np.exp(-np.clip(shifted, -20.0, 20.0)))
    return np.round(probs, 4)


def train_and_evaluate_anomaly_detection(
    feature_df: pd.DataFrame,
    actors: list[dict[str, Any]],
    n_estimators: int = 200,
    seed: int = 42,
    max_fpr_guard: float = 0.08,
) -> dict[str, Any]:
    """
    Huấn luyện Isolation Forest hoàn toàn không giám sát trên tập tác nhân bình thường (train),
    tối ưu ngưỡng quyết định trên tập kiểm định (val) theo F1 kết hợp kiểm soát FPR,
    và đánh giá độc lập trên tập kiểm thử (test).
    """
    actor_meta_df = pd.DataFrame(actors)[["actor_id", "split", "is_anomaly", "scenario"]]
    merged = feature_df.merge(actor_meta_df, on="actor_id", how="inner")

    train_df = merged[merged["split"] == "train"].reset_index(drop=True)
    val_df = merged[merged["split"] == "val"].reset_index(drop=True)
    test_df = merged[merged["split"] == "test"].reset_index(drop=True)

    X_train = np.log1p(np.maximum(train_df[ANOMALY_FEATURE_NAMES].to_numpy(dtype=np.float64), 0.0))
    X_val = np.log1p(np.maximum(val_df[ANOMALY_FEATURE_NAMES].to_numpy(dtype=np.float64), 0.0))
    X_test = np.log1p(np.maximum(test_df[ANOMALY_FEATURE_NAMES].to_numpy(dtype=np.float64), 0.0))

    model = IsolationForest(
        n_estimators=n_estimators,
        max_samples="auto",
        contamination="auto",
        random_state=seed,
    )
    model.fit(X_train)

    # Điểm bất thường càng cao càng bất thường: score = -decision_function(X)
    val_raw_scores = -model.decision_function(X_val)
    test_raw_scores = -model.decision_function(X_test)

    y_val = val_df["is_anomaly"].to_numpy(dtype=np.int32)
    y_test = test_df["is_anomaly"].to_numpy(dtype=np.int32)

    # Dò ngưỡng tau trên tập validation tối ưu F1 ưu tiên FPR <= max_fpr_guard
    candidate_thresholds = np.unique(np.round(val_raw_scores, 6))
    best_tau = 0.0
    best_key = (-1.0, -1.0, -1.0)

    for tau in candidate_thresholds:
        preds = (val_raw_scores >= tau).astype(np.int32)
        m = _binary_metrics(y_val, preds)
        within_guard = 1.0 if m["fpr"] <= max_fpr_guard else 0.0
        key = (within_guard, m["f1_score"], -m["fpr"])
        if key > best_key:
            best_key = key
            best_tau = float(tau)

    val_preds = (val_raw_scores >= best_tau).astype(np.int32)
    test_preds = (test_raw_scores >= best_tau).astype(np.int32)

    val_metrics = _binary_metrics(y_val, val_preds)
    test_metrics = _binary_metrics(y_test, test_preds)

    # Phân tích tỷ lệ phát hiện theo từng kịch bản trên tập test
    scenario_breakdown: dict[str, dict[str, int]] = {}
    for idx, row in test_df.iterrows():
        sc = str(row["scenario"])
        if sc not in scenario_breakdown:
            scenario_breakdown[sc] = {"total": 0, "flagged": 0}
        scenario_breakdown[sc]["total"] += 1
        if int(test_preds[idx]) == 1:
            scenario_breakdown[sc]["flagged"] += 1

    test_norm_scores = _normalize_scores_to_01(test_raw_scores, best_tau)
    test_alerts: list[dict[str, Any]] = []
    for idx, row in test_df.iterrows():
        test_alerts.append(
            {
                "actor_id": str(row["actor_id"]),
                "scenario": str(row["scenario"]),
                "true_label": int(row["is_anomaly"]),
                "predicted_anomaly": bool(test_preds[idx] == 1),
                "raw_score": round(float(test_raw_scores[idx]), 4),
                "anomaly_score": float(test_norm_scores[idx]),
                "burst_ratio": round(float(row["burst_ratio"]), 2),
                "login_failed_1h": int(row["login_failed_1h"]),
                "friend_req_1h": int(row["friend_req_1h"]),
                "post_created_1h": int(row["post_created_1h"]),
                "comment_created_1h": int(row["comment_created_1h"]),
            }
        )
    test_alerts.sort(key=lambda item: (-item["raw_score"], item["actor_id"]))

    return {
        "model": f"IsolationForest (n_estimators={n_estimators})",
        "feature_names": ANOMALY_FEATURE_NAMES,
        "selected_threshold": round(best_tau, 4),
        "split_summary": {
            "train_normal_actors": int(len(train_df)),
            "val_actors": int(len(val_df)),
            "test_actors": int(len(test_df)),
            "total_actors": int(len(merged)),
        },
        "validation_metrics": val_metrics,
        "test_metrics": test_metrics,
        "scenario_breakdown": scenario_breakdown,
        "test_predictions": test_alerts,
    }


def fit_and_score_live_accounts(
    feature_df: pd.DataFrame,
    n_estimators: int = 200,
    seed: int = 42,
) -> list[dict[str, Any]]:
    """
    Chấm điểm hành vi bất thường cho danh sách tài khoản thật từ Neo4j
    bằng Isolation Forest trên 13 đặc trưng PySpark.
    """
    if feature_df.empty:
        return []

    X = feature_df[ANOMALY_FEATURE_NAMES].to_numpy(dtype=np.float64)
    total_activity = np.sum(X[:, :12], axis=1)

    # Nếu toàn bộ hệ thống chưa có hoạt động nổi bật nào -> tất cả điểm = 0.0
    if np.all(total_activity == 0) or len(feature_df) < 4:
        return [
            {
                "actor_id": str(row["actor_id"]),
                "ml_anomaly_score": 0.0,
                "ml_anomaly_flag": False,
            }
            for _, row in feature_df.iterrows()
        ]

    X_scaled = np.log1p(np.maximum(X, 0.0))

    model = IsolationForest(
        n_estimators=n_estimators,
        contamination=0.1,
        random_state=seed,
    )
    preds = model.fit_predict(X_scaled)  # -1 = anomaly, 1 = normal
    raw_scores = -model.decision_function(X_scaled)
    norm_scores = _normalize_scores_to_01(raw_scores, threshold=0.0)

    results: list[dict[str, Any]] = []
    for idx, row in feature_df.iterrows():
        is_active_enough = float(total_activity[idx]) >= 5.0
        flagged = bool(preds[idx] == -1 and is_active_enough)
        score = float(norm_scores[idx]) if is_active_enough else round(float(norm_scores[idx]) * 0.25, 4)
        results.append(
            {
                "actor_id": str(row["actor_id"]),
                "ml_anomaly_score": score,
                "ml_anomaly_flag": flagged,
            }
        )

    return results
