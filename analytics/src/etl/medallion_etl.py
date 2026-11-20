from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.types import IntegerType, StringType, StructField, StructType


def _logical_sha256(rows: list[str]) -> str:
    h = hashlib.sha256()
    for r in sorted(rows):
        h.update(r.encode("utf-8"))
        h.update(b"\n")
    return h.hexdigest()


def run_graph_medallion_etl(
    spark: SparkSession,
    raw_edge_file: Path,
    bronze_dir: Path,
    silver_dir: Path,
    gold_dir: Path,
    dataset_name: str = "synthetic_graph",
) -> dict[str, Any]:
    """
    Quy trình PySpark Medallion ETL trên định dạng Apache Parquet (Snappy):
      - Bronze: giữ nguyên toàn bộ dòng thô kèm line_number, record_id, ingested_at.
      - Silver: kiểm tra cú pháp, tách dòng lỗi/comment/trống/self-loop vào Quarantine,
                chuẩn hóa cạnh vô hướng (src < dst) & khử trùng lặp kèm occurrence_count,
                kiểm chứng hệ phương trình bảo toàn chất lượng dữ liệu.
      - Gold  : tạo danh mục nút (nodes.parquet) & danh sách cạnh sạch (edges.parquet),
                kiểm chứng toàn vẹn tham chiếu & mã băm SHA-256 logic.
    """
    ingested_at = datetime.now(timezone.utc).isoformat()
    raw_lines = raw_edge_file.read_text(encoding="utf-8").splitlines()

    bronze_schema = StructType(
        [
            StructField("line_number", IntegerType(), False),
            StructField("record_id", StringType(), False),
            StructField("raw_line", StringType(), False),
            StructField("source_file", StringType(), False),
            StructField("ingested_at", StringType(), False),
        ]
    )

    bronze_rows = [
        (idx + 1, f"{dataset_name}_{idx + 1:06d}", line, raw_edge_file.name, ingested_at)
        for idx, line in enumerate(raw_lines)
    ]

    bronze_df = spark.createDataFrame(bronze_rows, schema=bronze_schema)
    bronze_out = bronze_dir / f"{dataset_name}_raw.parquet"
    bronze_out.parent.mkdir(parents=True, exist_ok=True)
    bronze_df.write.mode("overwrite").parquet(str(bronze_out))

    # --- TẦNG SILVER & QUARANTINE ---
    trimmed = F.trim(F.col("raw_line"))
    tokens = F.split(trimmed, r"\s+")

    parsed_df = (
        spark.read.parquet(str(bronze_out))
        .withColumn("trimmed", trimmed)
        .withColumn("tokens", tokens)
        .withColumn("token_count", F.size(F.col("tokens")))
        .withColumn("raw_u", F.when(F.col("token_count") >= 1, F.col("tokens")[0]))
        .withColumn("raw_v", F.when(F.col("token_count") >= 2, F.col("tokens")[1]))
        .withColumn("u_valid_fmt", F.col("raw_u").rlike(r"^[0-9]+$"))
        .withColumn("v_valid_fmt", F.col("raw_v").rlike(r"^[0-9]+$"))
        .withColumn(
            "u_int",
            F.when(F.col("u_valid_fmt"), F.col("raw_u").cast("bigint")),
        )
        .withColumn(
            "v_int",
            F.when(F.col("v_valid_fmt"), F.col("raw_v").cast("bigint")),
        )
        .withColumn(
            "error_code",
            F.when(F.col("trimmed") == "", F.lit("EMPTY_LINE"))
            .when(F.col("trimmed").startswith("#"), F.lit("COMMENT_LINE"))
            .when(F.col("token_count") != 2, F.lit("INVALID_COLUMN_COUNT"))
            .when(~(F.col("u_valid_fmt") & F.col("v_valid_fmt")), F.lit("NON_INTEGER_NODE_ID"))
            .when(F.col("u_int") == F.col("v_int"), F.lit("SELF_LOOP"))
            .otherwise(F.lit(None).cast(StringType())),
        )
    )

    quarantine_df = parsed_df.filter(F.col("error_code").isNotNull()).select(
        "line_number", "record_id", "raw_line", "error_code", "ingested_at"
    )
    valid_df = (
        parsed_df.filter(F.col("error_code").isNull())
        .withColumn("src_node", F.least(F.col("u_int"), F.col("v_int")))
        .withColumn("dst_node", F.greatest(F.col("u_int"), F.col("v_int")))
    )

    silver_clean_df = (
        valid_df.groupBy("src_node", "dst_node")
        .agg(
            F.count("*").alias("occurrence_count"),
            F.min("line_number").alias("first_line_number"),
        )
        .orderBy("src_node", "dst_node")
    )

    silver_clean_out = silver_dir / f"{dataset_name}_edges_clean.parquet"
    silver_quarantine_out = silver_dir / f"{dataset_name}_edges_quarantine.parquet"
    silver_clean_out.parent.mkdir(parents=True, exist_ok=True)
    silver_clean_df.write.mode("overwrite").parquet(str(silver_clean_out))
    quarantine_df.write.mode("overwrite").parquet(str(silver_quarantine_out))

    # Kiểm chứng hệ phương trình bảo toàn chất lượng dữ liệu
    total_raw_rows = bronze_df.count()
    quarantined_rows = quarantine_df.count()
    valid_input_rows = valid_df.count()
    unique_edges_count = silver_clean_df.count()
    sum_occurrences = (
        silver_clean_df.agg(F.coalesce(F.sum("occurrence_count"), F.lit(0)).alias("s"))
        .collect()[0]["s"]
    )
    duplicate_edges_merged = int(valid_input_rows - unique_edges_count)

    assert total_raw_rows == valid_input_rows + quarantined_rows, (
        f"Conservation check failed: {total_raw_rows} != {valid_input_rows} + {quarantined_rows}"
    )
    assert valid_input_rows == int(sum_occurrences), (
        f"Occurrence sum check failed: {valid_input_rows} != {sum_occurrences}"
    )

    quarantine_breakdown = {
        row["error_code"]: int(row["cnt"])
        for row in quarantine_df.groupBy("error_code").count().withColumnRenamed("count", "cnt").collect()
    }

    # --- TẦNG GOLD ---
    silver_read = spark.read.parquet(str(silver_clean_out))
    nodes_df = (
        silver_read.select(F.col("src_node").alias("node_id"))
        .union(silver_read.select(F.col("dst_node").alias("node_id")))
        .distinct()
        .orderBy("node_id")
    )
    edges_gold_df = silver_read.select("src_node", "dst_node").orderBy("src_node", "dst_node")

    gold_nodes_out = gold_dir / f"{dataset_name}_nodes.parquet"
    gold_edges_out = gold_dir / f"{dataset_name}_edges.parquet"
    gold_nodes_out.parent.mkdir(parents=True, exist_ok=True)
    nodes_df.write.mode("overwrite").parquet(str(gold_nodes_out))
    edges_gold_df.write.mode("overwrite").parquet(str(gold_edges_out))

    # Kiểm chứng toàn vẹn tham chiếu trên bảng Gold đã ghi xuống đĩa
    g_nodes = spark.read.parquet(str(gold_nodes_out))
    g_edges = spark.read.parquet(str(gold_edges_out))

    missing_src = g_edges.join(g_nodes, g_edges.src_node == g_nodes.node_id, "left_anti").count()
    missing_dst = g_edges.join(g_nodes, g_edges.dst_node == g_nodes.node_id, "left_anti").count()
    assert missing_src == 0 and missing_dst == 0, "Gold referential integrity check failed"

    node_rows_str = [str(r["node_id"]) for r in g_nodes.collect()]
    edge_rows_str = [f"{r['src_node']}:{r['dst_node']}" for r in g_edges.collect()]

    return {
        "dataset": dataset_name,
        "format": "Apache Parquet (Snappy)",
        "ingested_at": ingested_at,
        "bronze": {
            "path": str(bronze_out),
            "total_raw_rows": int(total_raw_rows),
        },
        "silver": {
            "clean_path": str(silver_clean_out),
            "quarantine_path": str(silver_quarantine_out),
            "valid_input_rows": int(valid_input_rows),
            "unique_edges": int(unique_edges_count),
            "duplicate_edges_merged": duplicate_edges_merged,
            "quarantined_rows": int(quarantined_rows),
            "quarantine_breakdown": quarantine_breakdown,
            "conservation_verified": True,
        },
        "gold": {
            "nodes_path": str(gold_nodes_out),
            "edges_path": str(gold_edges_out),
            "node_count": len(node_rows_str),
            "edge_count": len(edge_rows_str),
            "referential_integrity_verified": True,
            "nodes_sha256": _logical_sha256(node_rows_str),
            "edges_sha256": _logical_sha256(edge_rows_str),
        },
    }
