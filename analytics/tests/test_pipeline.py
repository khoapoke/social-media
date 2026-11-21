from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from src.etl.medallion_etl import run_graph_medallion_etl
from src.features.anomaly_features import ANOMALY_FEATURE_NAMES, extract_causal_window_features_spark
from src.generators.synthetic_data import (
    generate_synthetic_behavior_events,
    generate_synthetic_graph_raw,
)
from src.models.anomaly_detection import train_and_evaluate_anomaly_detection
from src.models.link_prediction import (
    apply_pretrained_link_prediction,
    train_and_evaluate_link_prediction,
)
from src.spark_session import build_spark_session


@pytest.fixture(scope="module")
def spark():
    session = build_spark_session("WeylumePytest")
    yield session
    session.stop()


def test_medallion_etl_conservation_and_quarantine(spark, tmp_path: Path):
    raw_file = tmp_path / "raw" / "edges.txt"
    generate_synthetic_graph_raw(raw_file, num_nodes=48, seed=42)

    report = run_graph_medallion_etl(
        spark=spark,
        raw_edge_file=raw_file,
        bronze_dir=tmp_path / "bronze",
        silver_dir=tmp_path / "silver",
        gold_dir=tmp_path / "gold",
        dataset_name="test_graph",
    )

    assert report["silver"]["conservation_verified"] is True
    assert report["gold"]["referential_integrity_verified"] is True
    assert report["silver"]["duplicate_edges_merged"] == 2
    assert report["silver"]["quarantined_rows"] == 6
    assert report["silver"]["quarantine_breakdown"]["SELF_LOOP"] == 1
    assert report["silver"]["quarantine_breakdown"]["NON_INTEGER_NODE_ID"] == 2
    assert report["silver"]["quarantine_breakdown"]["INVALID_COLUMN_COUNT"] == 1
    assert report["gold"]["node_count"] == 48


def test_causal_sliding_window_excludes_future_events(spark):
    ref = datetime(2026, 10, 5, 12, 0, 0, tzinfo=timezone.utc)
    actors = [
        {"actor_id": "a_causal", "reference_ts": ref.isoformat()},
        {"actor_id": "a_empty", "reference_ts": ref.isoformat()},
    ]
    events = [
        # Hợp lệ trong cửa sổ 1h [t-1h, t)
        {
            "event_id": "e1",
            "actor_id": "a_causal",
            "event_type": "LOGIN_FAILED",
            "target_id": "login",
            "event_ts": (ref - timedelta(minutes=10)).isoformat(),
        },
        # Hợp lệ trong cửa sổ 24h nhưng ngoài 1h
        {
            "event_id": "e2",
            "actor_id": "a_causal",
            "event_type": "LOGIN_FAILED",
            "target_id": "login",
            "event_ts": (ref - timedelta(hours=5)).isoformat(),
        },
        # Sự kiện tại đúng mốc t (phải bị loại vì nhân quả chặt < t)
        {
            "event_id": "e3_at_t",
            "actor_id": "a_causal",
            "event_type": "LOGIN_FAILED",
            "target_id": "login",
            "event_ts": ref.isoformat(),
        },
        # Sự kiện tương lai (phải bị loại)
        {
            "event_id": "e4_future",
            "actor_id": "a_causal",
            "event_type": "POST_CREATED",
            "target_id": "p1",
            "event_ts": (ref + timedelta(minutes=5)).isoformat(),
        },
        # Sự kiện quá cũ (> 24h, phải bị loại)
        {
            "event_id": "e5_old",
            "actor_id": "a_causal",
            "event_type": "POST_CREATED",
            "target_id": "p2",
            "event_ts": (ref - timedelta(hours=25)).isoformat(),
        },
    ]

    df = extract_causal_window_features_spark(spark, actors, events)
    assert list(df.columns) == ["actor_id", "reference_ts", *ANOMALY_FEATURE_NAMES]

    row_causal = df[df["actor_id"] == "a_causal"].iloc[0]
    assert int(row_causal["login_failed_1h"]) == 1
    assert int(row_causal["login_failed_24h"]) == 2
    assert int(row_causal["post_created_1h"]) == 0
    assert int(row_causal["post_created_24h"]) == 0

    row_empty = df[df["actor_id"] == "a_empty"].iloc[0]
    assert int(row_empty["login_failed_24h"]) == 0
    assert float(row_empty["burst_ratio"]) == 0.0


def test_models_reproducibility_and_quality(spark, tmp_path: Path):
    raw_file = tmp_path / "raw" / "edges.txt"
    generate_synthetic_graph_raw(raw_file, num_nodes=48, seed=42)
    etl = run_graph_medallion_etl(
        spark=spark,
        raw_edge_file=raw_file,
        bronze_dir=tmp_path / "bronze",
        silver_dir=tmp_path / "silver",
        gold_dir=tmp_path / "gold",
        dataset_name="repro_graph",
    )
    nodes = [int(r["node_id"]) for r in spark.read.parquet(etl["gold"]["nodes_path"]).collect()]
    edges = [
        (int(r["src_node"]), int(r["dst_node"]))
        for r in spark.read.parquet(etl["gold"]["edges_path"]).collect()
    ]

    lp1 = train_and_evaluate_link_prediction(nodes, edges, seed=42)
    lp2 = train_and_evaluate_link_prediction(nodes, edges, seed=42)
    assert lp1["test_metrics"] == lp2["test_metrics"]
    assert lp1["serving"]["coverage_ratio"] == 1.0
    assert lp1["test_metrics"]["logistic_regression"]["roc_auc"] >= 0.65

    actors, events = generate_synthetic_behavior_events(seed=42)
    feat_df = extract_causal_window_features_spark(spark, actors, events)
    ad1 = train_and_evaluate_anomaly_detection(feat_df, actors, n_estimators=200, seed=42)
    ad2 = train_and_evaluate_anomaly_detection(feat_df, actors, n_estimators=200, seed=42)
    assert ad1["test_metrics"] == ad2["test_metrics"]
    assert ad1["test_metrics"]["f1_score"] >= 0.85

    # Kiểm chứng áp dụng (transfer) model đã train sang một đồ thị ứng dụng nhỏ (giống Neo4j)
    small_nodes = list(range(8))
    small_edges = [(0, 1), (0, 2), (1, 2), (1, 3), (2, 3), (3, 4), (4, 5), (5, 6), (4, 6), (6, 7)]
    transferred = apply_pretrained_link_prediction(
        nodes=small_nodes,
        edges=small_edges,
        model_artifact=lp1["model_artifact"],
        seed=42,
        top_k_serve=5,
    )
    assert transferred["mode"] == "transfer_from_pretrained"
    assert transferred["serving"]["total_recommendations"] > 0
    assert transferred["serving"]["coverage_ratio"] == 1.0
