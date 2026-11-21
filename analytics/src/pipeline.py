from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yaml

from src.datasets.facebook_snap import ensure_facebook_dataset
from src.etl.medallion_etl import run_graph_medallion_etl
from src.features.anomaly_features import extract_causal_window_features_spark
from src.generators.synthetic_data import (
    generate_synthetic_behavior_events,
    generate_synthetic_graph_raw,
)
from src.models.anomaly_detection import (
    fit_and_score_live_accounts,
    train_and_evaluate_anomaly_detection,
)
from src.models.link_prediction import (
    apply_pretrained_link_prediction,
    train_and_evaluate_link_prediction,
)
from src.neo4j_io.export_snapshot import export_neo4j_snapshot
from src.neo4j_io.import_ml_results import write_ml_results_to_neo4j
from src.spark_session import build_spark_session


def load_config(config_path: Path) -> dict[str, Any]:
    return yaml.safe_load(config_path.read_text(encoding="utf-8"))


def _save_link_pred_model_artifact(output_dir: Path, artifact: dict[str, Any]) -> Path:
    model_file = output_dir / "link-prediction-model.json"
    model_file.write_text(json.dumps(artifact, indent=2, ensure_ascii=False), encoding="utf-8")
    return model_file


def _load_link_pred_model_artifact(output_dir: Path) -> dict[str, Any] | None:
    model_file = output_dir / "link-prediction-model.json"
    if not model_file.exists():
        return None
    return json.loads(model_file.read_text(encoding="utf-8"))


def run_facebook_pipeline(root_dir: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    """
    Chế độ 1 (Khuyến nghị): Chạy PySpark Medallion ETL + Link Prediction trên bộ dữ liệu thực
    Stanford SNAP Social Circles: Facebook (4.039 đỉnh, 88.234 cạnh), lưu artifact trọng số mô hình
    để áp dụng sang Neo4j, kèm benchmark Isolation Forest (13 đặc trưng cửa sổ trượt PySpark).
    """
    seed = int(cfg["seed"])
    raw_dir = root_dir / cfg["paths"]["raw_dir"]
    bronze_dir = root_dir / cfg["paths"]["bronze_dir"]
    silver_dir = root_dir / cfg["paths"]["silver_dir"]
    gold_dir = root_dir / cfg["paths"]["gold_dir"]
    output_dir = root_dir / cfg["paths"]["output_dir"]
    output_dir.mkdir(parents=True, exist_ok=True)

    fb_cfg = cfg.get("datasets", {}).get("facebook_snap", {})
    fb_info = ensure_facebook_dataset(
        raw_dir=raw_dir,
        url=str(fb_cfg.get("url", "https://snap.stanford.edu/data/facebook_combined.txt.gz")),
    )
    raw_graph_file = Path(fb_info["raw_file"])

    spark = build_spark_session("WeylumeFacebookPipeline")
    try:
        etl_report = run_graph_medallion_etl(
            spark=spark,
            raw_edge_file=raw_graph_file,
            bronze_dir=bronze_dir,
            silver_dir=silver_dir,
            gold_dir=gold_dir,
            dataset_name="facebook_snap",
        )

        gold_nodes_df = spark.read.parquet(etl_report["gold"]["nodes_path"])
        gold_edges_df = spark.read.parquet(etl_report["gold"]["edges_path"])
        nodes = [int(r["node_id"]) for r in gold_nodes_df.collect()]
        edges = [(int(r["src_node"]), int(r["dst_node"])) for r in gold_edges_df.collect()]

        lp_full = train_and_evaluate_link_prediction(
            nodes=nodes,
            edges=edges,
            seed=seed,
            observed_ratio=float(cfg["link_prediction"]["observed_ratio"]),
            c_grid=list(cfg["link_prediction"]["c_grid"]),
            top_k_serve=int(cfg["link_prediction"]["top_k_serve"]),
            max_serve_nodes=int(fb_cfg.get("max_serve_nodes", 100)),
            max_eval_sources=int(fb_cfg.get("max_eval_sources", 300)),
            max_neg_samples=int(fb_cfg.get("max_neg_samples", 25000)),
            dataset_name="facebook_snap",
            model_version=str(
                cfg["link_prediction"].get("facebook_model_version", "logreg-facebook-6feat-v1")
            ),
        )

        model_artifact = lp_full.pop("model_artifact")
        model_path = _save_link_pred_model_artifact(output_dir, model_artifact)

        actors, events = generate_synthetic_behavior_events(seed=seed)
        anomaly_feat_df = extract_causal_window_features_spark(spark, actors, events)
        anomaly_report = train_and_evaluate_anomaly_detection(
            feature_df=anomaly_feat_df,
            actors=actors,
            n_estimators=int(cfg["anomaly_detection"]["n_estimators"]),
            seed=seed,
            max_fpr_guard=float(cfg["anomaly_detection"]["max_fpr_guard"]),
        )
    finally:
        spark.stop()

    bundle = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "seed": seed,
        "dataset_id": fb_info["dataset_id"],
        "dataset_label": fb_info["dataset_label"],
        "dataset_source": fb_info,
        "engine": "Apache Spark (PySpark) + Apache Parquet (Snappy) + Scikit-learn",
        "medallion_etl": etl_report,
        "link_prediction": lp_full,
        "anomaly_detection": {
            **anomaly_report,
            "total_events_processed": len(events),
        },
    }

    out_file = output_dir / "research-bundle.json"
    out_file.write_text(json.dumps(bundle, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[Pipeline:facebook] Wrote research bundle -> {out_file}")
    print(f"[Pipeline:facebook] Saved trained model artifact -> {model_path}")
    print(
        f"  ETL Gold: {etl_report['gold']['node_count']} nodes, {etl_report['gold']['edge_count']} edges "
        f"(quarantined={etl_report['silver']['quarantined_rows']}, dedup={etl_report['silver']['duplicate_edges_merged']})"
    )
    lp_lr = lp_full["test_metrics"]["logistic_regression"]
    lp_cn = lp_full["test_metrics"]["baseline_common_neighbors"]
    print(
        f"  LinkPred (Facebook): LR ROC-AUC={lp_lr['roc_auc']} vs CN={lp_cn['roc_auc']} | "
        f"AP LR={lp_lr['average_precision']} vs CN={lp_cn['average_precision']} | "
        f"Recall@10 LR={lp_lr['recall_at_10']} vs CN={lp_cn['recall_at_10']}"
    )
    ad_test = anomaly_report["test_metrics"]
    print(
        f"  Anomaly : IsoForest F1={ad_test['f1_score']} Precision={ad_test['precision']} "
        f"Recall={ad_test['recall']} FPR={ad_test['fpr']}"
    )
    return bundle


def run_synthetic_pipeline(root_dir: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    """Chế độ dự phòng: Chạy benchmark trên đồ thị tổng hợp 48 nút -> xuất research-bundle.json."""
    seed = int(cfg["seed"])
    raw_dir = root_dir / cfg["paths"]["raw_dir"]
    bronze_dir = root_dir / cfg["paths"]["bronze_dir"]
    silver_dir = root_dir / cfg["paths"]["silver_dir"]
    gold_dir = root_dir / cfg["paths"]["gold_dir"]
    output_dir = root_dir / cfg["paths"]["output_dir"]
    output_dir.mkdir(parents=True, exist_ok=True)

    raw_graph_file = raw_dir / "synthetic_edges.txt"
    gen_info = generate_synthetic_graph_raw(
        raw_graph_file,
        num_nodes=int(cfg["link_prediction"]["num_nodes"]),
        seed=seed,
    )

    spark = build_spark_session("WeylumeSyntheticPipeline")
    try:
        etl_report = run_graph_medallion_etl(
            spark=spark,
            raw_edge_file=raw_graph_file,
            bronze_dir=bronze_dir,
            silver_dir=silver_dir,
            gold_dir=gold_dir,
            dataset_name="synthetic_graph",
        )

        gold_nodes_df = spark.read.parquet(etl_report["gold"]["nodes_path"])
        gold_edges_df = spark.read.parquet(etl_report["gold"]["edges_path"])
        nodes = [int(r["node_id"]) for r in gold_nodes_df.collect()]
        edges = [(int(r["src_node"]), int(r["dst_node"])) for r in gold_edges_df.collect()]

        link_pred_report = train_and_evaluate_link_prediction(
            nodes=nodes,
            edges=edges,
            seed=seed,
            observed_ratio=float(cfg["link_prediction"]["observed_ratio"]),
            c_grid=list(cfg["link_prediction"]["c_grid"]),
            top_k_serve=int(cfg["link_prediction"]["top_k_serve"]),
            dataset_name="synthetic_graph",
            model_version=str(cfg["link_prediction"]["model_version"]),
        )
        link_pred_report.pop("model_artifact", None)

        actors, events = generate_synthetic_behavior_events(seed=seed)
        anomaly_feat_df = extract_causal_window_features_spark(spark, actors, events)

        anomaly_report = train_and_evaluate_anomaly_detection(
            feature_df=anomaly_feat_df,
            actors=actors,
            n_estimators=int(cfg["anomaly_detection"]["n_estimators"]),
            seed=seed,
            max_fpr_guard=float(cfg["anomaly_detection"]["max_fpr_guard"]),
        )
    finally:
        spark.stop()

    bundle = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "seed": seed,
        "dataset_id": "synthetic_graph",
        "dataset_label": "Synthetic Social Graph (48 nút)",
        "engine": "Apache Spark (PySpark) + Apache Parquet (Snappy) + Scikit-learn",
        "raw_generation": gen_info,
        "medallion_etl": etl_report,
        "link_prediction": link_pred_report,
        "anomaly_detection": {
            **anomaly_report,
            "total_events_processed": len(events),
        },
    }

    out_file = output_dir / "research-bundle.json"
    out_file.write_text(json.dumps(bundle, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[Pipeline:synthetic] Wrote research bundle -> {out_file}")
    return bundle


def run_neo4j_sync_pipeline(root_dir: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    """
    Chế độ 2: Đồng bộ hai chiều với Neo4j thực tế của ứng dụng:
      - Xuất snapshot đồ thị người dùng & sự kiện 24h từ Neo4j.
      - Chạy PySpark Medallion ETL trên neo4j_live_graph.
      - Nạp mô hình Logistic Regression đã huấn luyện từ bộ Facebook SNAP (link-prediction-model.json)
        để suy luận xác suất gợi ý cho toàn bộ tài khoản Neo4j (nếu chưa có artifact sẽ tự train cục bộ).
      - Chạy PySpark 13 đặc trưng + Isolation Forest chấm điểm bất thường tài khoản thật.
      - Ghi ngược cạnh [:ML_RECOMMENDED] & thuộc tính mlAnomalyScore vào Neo4j.
    """
    seed = int(cfg["seed"])
    raw_dir = root_dir / cfg["paths"]["raw_dir"]
    bronze_dir = root_dir / cfg["paths"]["bronze_dir"]
    silver_dir = root_dir / cfg["paths"]["silver_dir"]
    gold_dir = root_dir / cfg["paths"]["gold_dir"]
    output_dir = root_dir / cfg["paths"]["output_dir"]
    output_dir.mkdir(parents=True, exist_ok=True)

    snapshot = export_neo4j_snapshot(raw_dir)
    int_to_id: dict[int, str] = snapshot["int_to_id"]
    pretrained_model = _load_link_pred_model_artifact(output_dir)

    spark = build_spark_session("WeylumeNeo4jSyncPipeline")
    try:
        etl_report = run_graph_medallion_etl(
            spark=spark,
            raw_edge_file=snapshot["edge_file"],
            bronze_dir=bronze_dir,
            silver_dir=silver_dir,
            gold_dir=gold_dir,
            dataset_name="neo4j_live_graph",
        )

        gold_nodes_df = spark.read.parquet(etl_report["gold"]["nodes_path"])
        gold_edges_df = spark.read.parquet(etl_report["gold"]["edges_path"])
        nodes = [int(r["node_id"]) for r in gold_nodes_df.collect()]
        edges = [(int(r["src_node"]), int(r["dst_node"])) for r in gold_edges_df.collect()]

        ml_recs_payload: list[dict[str, Any]] = []
        lp_summary: dict[str, Any] | None = None
        applied_model_version = str(cfg["link_prediction"]["model_version"])

        if pretrained_model is not None and len(nodes) >= 2:
            # Áp dụng trực tiếp trọng số mô hình đã học từ Facebook SNAP lên đồ thị Neo4j
            lp_res = apply_pretrained_link_prediction(
                nodes=nodes,
                edges=edges,
                model_artifact=pretrained_model,
                seed=seed,
                observed_ratio=float(cfg["link_prediction"]["observed_ratio"]),
                top_k_serve=int(cfg["link_prediction"]["top_k_serve"]),
            )
            applied_model_version = str(lp_res["model_version"])
            lp_summary = {
                "inference_mode": "pretrained_transfer",
                "trained_on_dataset": pretrained_model.get("trained_on_dataset", "facebook_snap"),
                "trained_nodes": pretrained_model.get("trained_nodes"),
                "trained_edges": pretrained_model.get("trained_edges"),
                "model_version": applied_model_version,
                "selected_c": lp_res["selected_c"],
                "feature_weights": lp_res["feature_weights"],
                "test_metrics": lp_res["test_metrics"],
                "total_recommendations": lp_res["serving"]["total_recommendations"],
            }
            recs_by_node = lp_res["serving"]["recommendations_by_node"]
        elif len(nodes) >= 6 and len(edges) >= 10:
            # Fallback tự huấn luyện cục bộ nếu chưa chạy --mode facebook
            lp_res = train_and_evaluate_link_prediction(
                nodes=nodes,
                edges=edges,
                seed=seed,
                observed_ratio=float(cfg["link_prediction"]["observed_ratio"]),
                c_grid=list(cfg["link_prediction"]["c_grid"]),
                top_k_serve=int(cfg["link_prediction"]["top_k_serve"]),
                dataset_name="neo4j_live_graph",
                model_version=applied_model_version,
            )
            lp_summary = {
                "inference_mode": "local_neo4j_train",
                "trained_on_dataset": "neo4j_live_graph",
                "model_version": applied_model_version,
                "selected_c": lp_res["selected_c"],
                "feature_weights": lp_res["feature_weights"],
                "test_metrics": lp_res["test_metrics"],
                "total_recommendations": lp_res["serving"]["total_recommendations"],
            }
            recs_by_node = lp_res["serving"]["recommendations_by_node"]
        else:
            recs_by_node = {}

        for src_str, recs in recs_by_node.items():
            src_uid = int_to_id.get(int(src_str))
            if not src_uid:
                continue
            for rec in recs:
                cand_uid = int_to_id.get(int(rec["candidate_node"]))
                if cand_uid and cand_uid != src_uid:
                    ml_recs_payload.append(
                        {
                            "user_id": src_uid,
                            "candidate_id": cand_uid,
                            "score": rec["score"],
                            "rank": rec["rank"],
                        }
                    )

        feat_df = extract_causal_window_features_spark(
            spark,
            actors=snapshot["actors"],
            events=snapshot["events"],
        )
        anomaly_scores = fit_and_score_live_accounts(
            feat_df,
            n_estimators=int(cfg["anomaly_detection"]["n_estimators"]),
            seed=seed,
        )
    finally:
        spark.stop()

    write_back = write_ml_results_to_neo4j(
        recommendations=ml_recs_payload,
        anomaly_scores=anomaly_scores,
        model_version=applied_model_version,
    )

    sync_report = {
        "mode": "neo4j-sync",
        "completed_at": datetime.now(timezone.utc).isoformat(),
        "snapshot": {
            "exported_at": snapshot["meta"]["exported_at"],
            "user_count": snapshot["meta"]["user_count"],
            "edge_count": snapshot["meta"]["edge_count"],
            "event_count": snapshot["meta"]["event_count"],
        },
        "medallion_etl": etl_report,
        "link_prediction_summary": lp_summary,
        "write_back": write_back,
    }

    out_file = output_dir / "neo4j-sync-status.json"
    out_file.write_text(json.dumps(sync_report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[Pipeline:neo4j-sync] Completed! Status -> {out_file}")
    print(
        f"  Applied model={applied_model_version} | Wrote {write_back['ml_recommended_edges_written']} "
        f"[:ML_RECOMMENDED] edges & scored {write_back['users_anomaly_scored']} users in Neo4j."
    )
    return sync_report


def main() -> None:
    parser = argparse.ArgumentParser(description="Weylume PySpark Big Data & ML Pipeline")
    parser.add_argument(
        "--mode",
        choices=["facebook", "synthetic", "neo4j-sync", "all"],
        default="facebook",
        help="Chọn chế độ: facebook (Stanford SNAP), synthetic (48 nút), neo4j-sync (áp dụng lên Neo4j thật), hoặc all (facebook + neo4j-sync)",
    )
    parser.add_argument(
        "--config",
        default="config/pipeline_config.yaml",
        help="Đường dẫn tới file cấu hình YAML",
    )
    args = parser.parse_args()

    root_dir = Path(__file__).resolve().parent.parent
    cfg = load_config(root_dir / args.config)

    if args.mode in ("facebook", "all"):
        run_facebook_pipeline(root_dir, cfg)
    if args.mode == "synthetic":
        run_synthetic_pipeline(root_dir, cfg)
    if args.mode in ("neo4j-sync", "all"):
        run_neo4j_sync_pipeline(root_dir, cfg)


if __name__ == "__main__":
    main()
