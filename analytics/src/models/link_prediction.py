from __future__ import annotations

import random
from typing import Any

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from src.features.graph_features import (
    GRAPH_FEATURE_NAMES,
    build_adjacency,
    build_feature_matrix,
    compute_pair_features,
    group_positive_targets_by_node,
)


def _evaluate_ranking_metrics(
    source_targets: dict[int, set[int]],
    scored_candidates: dict[int, list[tuple[int, float]]],
    ks: tuple[int, ...] = (5, 10),
) -> dict[str, float]:
    out: dict[str, float] = {}
    for k in ks:
        precisions: list[float] = []
        recalls: list[float] = []
        for u, truth in source_targets.items():
            if not truth:
                continue
            ranked = [v for v, _ in scored_candidates.get(u, [])[:k]]
            hits = len(truth.intersection(ranked))
            precisions.append(hits / float(k))
            recalls.append(hits / float(len(truth)))
        out[f"precision_at_{k}"] = round(float(np.mean(precisions)) if precisions else 0.0, 4)
        out[f"recall_at_{k}"] = round(float(np.mean(recalls)) if recalls else 0.0, 4)
    return out


def _score_per_source_candidates(
    nodes: list[int],
    observed_adj: dict[int, set[int]],
    pair_score_lookup: dict[tuple[int, int], float],
) -> dict[int, list[tuple[int, float]]]:
    ranked: dict[int, list[tuple[int, float]]] = {}
    for u in nodes:
        cands: list[tuple[int, float]] = []
        for v in nodes:
            if u == v or v in observed_adj[u]:
                continue
            key = (min(u, v), max(u, v))
            if key in pair_score_lookup:
                cands.append((v, pair_score_lookup[key]))
        cands.sort(key=lambda item: (-item[1], item[0]))
        ranked[u] = cands
    return ranked


def train_and_evaluate_link_prediction(
    nodes: list[int],
    edges: list[tuple[int, int]],
    seed: int = 42,
    observed_ratio: float = 0.70,
    c_grid: list[float] | None = None,
    top_k_serve: int = 10,
) -> dict[str, Any]:
    """
    Thực nghiệm dự đoán liên kết chống rò rỉ dữ liệu:
      - Tách tập cạnh thành observed (70%) và phần còn lại chia train/val/test dương.
      - Toàn bộ 6 đặc trưng chỉ trích xuất từ tập cạnh observed.
      - Chọn siêu tham số C tốt nhất của Logistic Regression trên validation theo Recall@10 -> AP.
      - So sánh công bằng với đường cơ sở Common Neighbors trên test.
      - Huấn luyện bản phục vụ trên toàn đồ thị sạch để suy luận Top-K gợi ý cho từng nút.
    """
    rng = random.Random(seed)
    c_values = c_grid or [0.01, 0.1, 1.0, 10.0]

    sorted_nodes = sorted(set(int(n) for n in nodes))
    all_edges = sorted({(min(int(u), int(v)), max(int(u), int(v))) for u, v in edges if u != v})
    shuffled_edges = list(all_edges)
    rng.shuffle(shuffled_edges)

    n_total = len(shuffled_edges)
    n_obs = max(1, int(round(n_total * observed_ratio)))
    rem = shuffled_edges[n_obs:]
    n_rem = len(rem)
    n_train_pos = max(1, n_rem // 3)
    n_val_pos = max(1, n_rem // 3)

    observed_edges = shuffled_edges[:n_obs]
    train_pos = rem[:n_train_pos]
    val_pos = rem[n_train_pos : n_train_pos + n_val_pos]
    test_pos = rem[n_train_pos + n_val_pos :]
    if not test_pos:
        test_pos = val_pos

    observed_adj = build_adjacency(sorted_nodes, observed_edges)
    all_edge_set = set(all_edges)

    # Tập mẫu âm không giao nhau (chưa từng tồn tại cạnh trong toàn đồ thị)
    all_non_edges = [
        (sorted_nodes[i], sorted_nodes[j])
        for i in range(len(sorted_nodes))
        for j in range(i + 1, len(sorted_nodes))
        if (sorted_nodes[i], sorted_nodes[j]) not in all_edge_set
    ]
    rng.shuffle(all_non_edges)

    train_neg_count = min(len(train_pos), len(all_non_edges))
    train_neg = all_non_edges[:train_neg_count]
    remaining_neg = all_non_edges[train_neg_count:]
    half_rem = len(remaining_neg) // 2
    val_neg = remaining_neg[:half_rem]
    test_neg = remaining_neg[half_rem:]

    X_train = build_feature_matrix(observed_adj, train_pos + train_neg)
    y_train = np.array([1] * len(train_pos) + [0] * len(train_neg), dtype=np.int32)

    val_pairs = val_pos + val_neg
    X_val = build_feature_matrix(observed_adj, val_pairs)
    y_val = np.array([1] * len(val_pos) + [0] * len(val_neg), dtype=np.int32)

    test_pairs = test_pos + test_neg
    X_test = build_feature_matrix(observed_adj, test_pairs)
    y_test = np.array([1] * len(test_pos) + [0] * len(test_neg), dtype=np.int32)

    val_targets = group_positive_targets_by_node(val_pos)
    test_targets = group_positive_targets_by_node(test_pos)

    best_c = c_values[0]
    best_model: Pipeline | None = None
    best_selection_key = (-1.0, -1.0)

    for c_val in c_values:
        model = Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "clf",
                    LogisticRegression(
                        C=float(c_val),
                        penalty="l2",
                        max_iter=1000,
                        random_state=seed,
                    ),
                ),
            ]
        )
        model.fit(X_train, y_train)
        val_probs = model.predict_proba(X_val)[:, 1]
        val_lookup = {pair: float(prob) for pair, prob in zip(val_pairs, val_probs)}
        val_ranked = _score_per_source_candidates(sorted_nodes, observed_adj, val_lookup)
        val_rank_metrics = _evaluate_ranking_metrics(val_targets, val_ranked, ks=(10,))
        val_ap = float(average_precision_score(y_val, val_probs)) if len(set(y_val)) > 1 else 0.0

        sel_key = (val_rank_metrics["recall_at_10"], val_ap)
        if sel_key > best_selection_key:
            best_selection_key = sel_key
            best_c = float(c_val)
            best_model = model

    assert best_model is not None

    # Đánh giá trên tập kiểm thử: Logistic Regression vs Baseline Common Neighbors
    lr_test_probs = best_model.predict_proba(X_test)[:, 1]
    cn_test_scores = X_test[:, 0]  # feature 0 = common_neighbors

    lr_lookup = {pair: float(prob) for pair, prob in zip(test_pairs, lr_test_probs)}
    cn_lookup = {pair: float(score) for pair, score in zip(test_pairs, cn_test_scores)}

    lr_ranked = _score_per_source_candidates(sorted_nodes, observed_adj, lr_lookup)
    cn_ranked = _score_per_source_candidates(sorted_nodes, observed_adj, cn_lookup)

    lr_rank_metrics = _evaluate_ranking_metrics(test_targets, lr_ranked, ks=(5, 10))
    cn_rank_metrics = _evaluate_ranking_metrics(test_targets, cn_ranked, ks=(5, 10))

    lr_metrics = {
        **lr_rank_metrics,
        "roc_auc": round(float(roc_auc_score(y_test, lr_test_probs)), 4),
        "average_precision": round(float(average_precision_score(y_test, lr_test_probs)), 4),
    }
    cn_metrics = {
        **cn_rank_metrics,
        "roc_auc": round(float(roc_auc_score(y_test, cn_test_scores)), 4),
        "average_precision": round(float(average_precision_score(y_test, cn_test_scores)), 4),
    }

    # Suy luận phục vụ Top-K trên toàn đồ thị sạch
    full_adj = build_adjacency(sorted_nodes, all_edges)
    recommendations_by_node: dict[str, list[dict[str, Any]]] = {}
    total_served = 0

    for u in sorted_nodes:
        candidate_pairs = [
            (u, v) for v in sorted_nodes if v != u and v not in full_adj[u]
        ]
        if not candidate_pairs:
            recommendations_by_node[str(u)] = []
            continue

        feats = np.array(
            [compute_pair_features(full_adj, u, v) for _, v in candidate_pairs],
            dtype=np.float64,
        )
        probs = best_model.predict_proba(feats)[:, 1]
        scored = sorted(
            [
                {
                    "candidate_node": int(v),
                    "score": round(float(prob), 4),
                    "common_neighbors": int(feat[0]),
                    "jaccard": round(float(feat[1]), 4),
                    "adamic_adar": round(float(feat[2]), 4),
                    "resource_allocation": round(float(feat[3]), 4),
                }
                for (_, v), feat, prob in zip(candidate_pairs, feats, probs)
            ],
            key=lambda item: (-item["score"], -item["common_neighbors"], item["candidate_node"]),
        )[:top_k_serve]

        for rank_idx, item in enumerate(scored, start=1):
            item["rank"] = rank_idx

        recommendations_by_node[str(u)] = scored
        total_served += len(scored)

    clf = best_model.named_steps["clf"]
    feature_weights = {
        name: round(float(weight), 4)
        for name, weight in zip(GRAPH_FEATURE_NAMES, clf.coef_[0])
    }

    return {
        "model": "LogisticRegression (L2)",
        "selected_c": best_c,
        "feature_names": GRAPH_FEATURE_NAMES,
        "feature_weights": feature_weights,
        "split_summary": {
            "total_nodes": len(sorted_nodes),
            "total_edges": n_total,
            "observed_edges": len(observed_edges),
            "train_pos": len(train_pos),
            "train_neg": len(train_neg),
            "val_pos": len(val_pos),
            "val_neg": len(val_neg),
            "test_pos": len(test_pos),
            "test_neg": len(test_neg),
        },
        "test_metrics": {
            "baseline_common_neighbors": cn_metrics,
            "logistic_regression": lr_metrics,
        },
        "serving": {
            "top_k": top_k_serve,
            "total_recommendations": total_served,
            "coverage_ratio": round(
                sum(1 for recs in recommendations_by_node.values() if recs)
                / float(max(len(sorted_nodes), 1)),
                4,
            ),
            "recommendations_by_node": recommendations_by_node,
        },
    }
