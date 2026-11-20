from __future__ import annotations

import os
from pyspark.sql import SparkSession


def build_spark_session(app_name: str = "WeylumeAnalytics") -> SparkSession:
    """Khởi tạo SparkSession cục bộ ổn định cho Parquet Snappy và cửa sổ thời gian UTC."""
    master = os.getenv("SPARK_MASTER", "local[2]")
    driver_memory = os.getenv("SPARK_DRIVER_MEMORY", "1g")

    spark = (
        SparkSession.builder.appName(app_name)
        .master(master)
        .config("spark.driver.memory", driver_memory)
        .config("spark.sql.session.timeZone", "UTC")
        .config("spark.sql.parquet.compression.codec", "snappy")
        .config("spark.sql.shuffle.partitions", "4")
        .config("spark.ui.enabled", "false")
        .getOrCreate()
    )
    spark.sparkContext.setLogLevel("ERROR")
    return spark
