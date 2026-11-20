from __future__ import annotations

from typing import Any

import pandas as pd
from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.types import StringType, StructField, StructType

ANOMALY_FEATURE_NAMES = [
    "login_failed_1h",
    "login_failed_24h",
    "friend_req_1h",
    "friend_req_24h",
    "distinct_friend_targets_1h",
    "post_created_1h",
    "post_created_24h",
    "comment_created_1h",
    "comment_created_24h",
    "distinct_comment_targets_1h",
    "post_liked_1h",
    "post_liked_24h",
    "burst_ratio",
]


def extract_causal_window_features_spark(
    spark: SparkSession,
    actors: list[dict[str, Any]],
    events: list[dict[str, Any]],
) -> pd.DataFrame:
    """
    Trích xuất 13 đặc trưng cửa sổ trượt nhân quả 1h [t-1h, t) và 24h [t-24h, t)
    hoàn toàn bằng PySpark SQL/DataFrame.
    - Tuyệt đối không nhận cột nhãn (is_anomaly) để chống rò rỉ nhãn.
    - Loại trừ mọi sự kiện có event_ts >= reference_ts (nhân quả chặt).
    """
    actor_schema = StructType(
        [
            StructField("actor_id", StringType(), False),
            StructField("reference_ts", StringType(), False),
        ]
    )
    event_schema = StructType(
        [
            StructField("event_id", StringType(), False),
            StructField("actor_id", StringType(), False),
            StructField("event_type", StringType(), False),
            StructField("target_id", StringType(), True),
            StructField("event_ts", StringType(), False),
        ]
    )

    actor_rows = [(a["actor_id"], a["reference_ts"]) for a in actors]
    event_rows = [
        (e["event_id"], e["actor_id"], e["event_type"], e.get("target_id"), e["event_ts"])
        for e in events
    ]

    actors_df = (
        spark.createDataFrame(actor_rows, schema=actor_schema)
        .withColumn("ref_ts", F.to_timestamp("reference_ts"))
        .withColumn("cutoff_1h", F.col("ref_ts") - F.expr("INTERVAL 1 HOUR"))
        .withColumn("cutoff_24h", F.col("ref_ts") - F.expr("INTERVAL 24 HOURS"))
    )

    events_df = spark.createDataFrame(event_rows, schema=event_schema).withColumn(
        "ev_ts", F.to_timestamp("event_ts")
    )

    # Left join giữ nguyên cả những actor có lịch sử trống (điều kiện biên)
    joined = actors_df.alias("a").join(
        events_df.alias("e"),
        on=(
            (F.col("a.actor_id") == F.col("e.actor_id"))
            & (F.col("e.ev_ts") >= F.col("a.cutoff_24h"))
            & (F.col("e.ev_ts") < F.col("a.ref_ts"))
        ),
        how="left",
    )

    in_1h = F.col("e.ev_ts") >= F.col("a.cutoff_1h")
    in_24h = F.col("e.ev_ts").isNotNull()

    agg_df = (
        joined.groupBy(F.col("a.actor_id").alias("actor_id"), F.col("a.reference_ts").alias("reference_ts"))
        .agg(
            F.sum(F.when(in_1h & (F.col("e.event_type") == "LOGIN_FAILED"), 1).otherwise(0)).alias("login_failed_1h"),
            F.sum(F.when(in_24h & (F.col("e.event_type") == "LOGIN_FAILED"), 1).otherwise(0)).alias("login_failed_24h"),
            F.sum(F.when(in_1h & (F.col("e.event_type") == "FRIEND_REQUEST_SENT"), 1).otherwise(0)).alias("friend_req_1h"),
            F.sum(F.when(in_24h & (F.col("e.event_type") == "FRIEND_REQUEST_SENT"), 1).otherwise(0)).alias("friend_req_24h"),
            F.countDistinct(
                F.when(in_1h & (F.col("e.event_type") == "FRIEND_REQUEST_SENT"), F.col("e.target_id"))
            ).alias("distinct_friend_targets_1h"),
            F.sum(F.when(in_1h & (F.col("e.event_type") == "POST_CREATED"), 1).otherwise(0)).alias("post_created_1h"),
            F.sum(F.when(in_24h & (F.col("e.event_type") == "POST_CREATED"), 1).otherwise(0)).alias("post_created_24h"),
            F.sum(F.when(in_1h & (F.col("e.event_type") == "COMMENT_CREATED"), 1).otherwise(0)).alias("comment_created_1h"),
            F.sum(F.when(in_24h & (F.col("e.event_type") == "COMMENT_CREATED"), 1).otherwise(0)).alias("comment_created_24h"),
            F.countDistinct(
                F.when(in_1h & (F.col("e.event_type") == "COMMENT_CREATED"), F.col("e.target_id"))
            ).alias("distinct_comment_targets_1h"),
            F.sum(F.when(in_1h & (F.col("e.event_type") == "POST_LIKED"), 1).otherwise(0)).alias("post_liked_1h"),
            F.sum(F.when(in_24h & (F.col("e.event_type") == "POST_LIKED"), 1).otherwise(0)).alias("post_liked_24h"),
        )
        .withColumn(
            "total_1h",
            F.col("login_failed_1h")
            + F.col("friend_req_1h")
            + F.col("post_created_1h")
            + F.col("comment_created_1h")
            + F.col("post_liked_1h"),
        )
        .withColumn(
            "total_24h",
            F.col("login_failed_24h")
            + F.col("friend_req_24h")
            + F.col("post_created_24h")
            + F.col("comment_created_24h")
            + F.col("post_liked_24h"),
        )
        .withColumn(
            "burst_ratio",
            F.col("total_1h").cast("double")
            / F.greatest((F.col("total_24h") - F.col("total_1h")).cast("double") / F.lit(23.0), F.lit(1.0)),
        )
        .select("actor_id", "reference_ts", *ANOMALY_FEATURE_NAMES)
        .orderBy("actor_id")
    )

    return agg_df.toPandas()
