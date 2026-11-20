from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from neo4j import GraphDatabase

from src.neo4j_io.export_snapshot import get_neo4j_credentials


def write_ml_results_to_neo4j(
    recommendations: list[dict[str, Any]],
    anomaly_scores: list[dict[str, Any]],
    model_version: str = "logreg-6feat-v1",
) -> dict[str, Any]:
    """
    Ghi ngược kết quả mô hình học máy vào Neo4j:
      1. Xóa cạnh [:ML_RECOMMENDED] cũ và tạo mới từ dự đoán Logistic Regression.
      2. Cập nhật thuộc tính mlAnomalyScore, mlAnomalyFlag, mlScoredAt lên các nút :User.
    """
    uri, user, password, database = get_neo4j_credentials()
    synced_at = datetime.now(timezone.utc).isoformat()

    driver = GraphDatabase.driver(uri, auth=(user, password))
    try:
        with driver.session(database=database) as session:
            # 1. Làm mới toàn bộ cạnh ML_RECOMMENDED
            session.run("MATCH ()-[r:ML_RECOMMENDED]->() DELETE r")

            edges_written = 0
            if recommendations:
                res = session.run(
                    """
                    UNWIND $rows AS row
                    MATCH (u:User { id: row.user_id }), (v:User { id: row.candidate_id })
                    WHERE u.id <> v.id
                      AND NOT (u)-[:FRIENDS]-(v)
                      AND NOT (u)-[:BLOCKED]-(v)
                    MERGE (u)-[r:ML_RECOMMENDED]->(v)
                    SET r.score = toFloat(row.score),
                        r.rank = toInteger(row.rank),
                        r.modelVersion = $modelVersion,
                        r.updatedAt = datetime($syncedAt)
                    RETURN count(r) AS cnt
                    """,
                    rows=recommendations,
                    modelVersion=model_version,
                    syncedAt=synced_at,
                )
                rec = res.single()
                edges_written = int(rec["cnt"]) if rec else 0

            # 2. Cập nhật điểm Isolation Forest lên User
            users_scored = 0
            if anomaly_scores:
                res2 = session.run(
                    """
                    UNWIND $rows AS row
                    MATCH (u:User { id: row.actor_id })
                    SET u.mlAnomalyScore = toFloat(row.ml_anomaly_score),
                        u.mlAnomalyFlag = row.ml_anomaly_flag,
                        u.mlScoredAt = datetime($syncedAt)
                    RETURN count(u) AS cnt
                    """,
                    rows=anomaly_scores,
                    syncedAt=synced_at,
                )
                rec2 = res2.single()
                users_scored = int(rec2["cnt"]) if rec2 else 0
    finally:
        driver.close()

    return {
        "synced_at": synced_at,
        "ml_recommended_edges_written": edges_written,
        "users_anomaly_scored": users_scored,
        "model_version": model_version,
    }
