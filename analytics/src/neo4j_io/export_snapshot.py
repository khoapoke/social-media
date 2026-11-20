from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from neo4j import GraphDatabase


def get_neo4j_credentials() -> tuple[str, str, str, str]:
    uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
    user = os.getenv("NEO4J_USER", "neo4j")
    password = os.getenv("NEO4J_PASSWORD", "weylume_password_123")
    database = os.getenv("NEO4J_DATABASE", "neo4j")
    return uri, user, password, database


def export_neo4j_snapshot(raw_dir: Path) -> dict[str, Any]:
    """
    Xuất snapshot đồ thị bạn bè & chuỗi sự kiện (AuthEvent + ActivityEvent) từ Neo4j
    sang thư mục raw/ kèm bảng ánh xạ node_int_id <-> user_id để chạy PySpark ETL & ML.
    """
    uri, user, password, database = get_neo4j_credentials()
    snapshot_dir = raw_dir / "neo4j_snapshot"
    snapshot_dir.mkdir(parents=True, exist_ok=True)
    exported_at = datetime.now(timezone.utc).isoformat()

    driver = GraphDatabase.driver(uri, auth=(user, password))
    try:
        with driver.session(database=database) as session:
            users_res = session.run(
                """
                MATCH (u:User)
                WHERE u.role <> 'ADMIN' AND u.status = 'ACTIVE'
                RETURN u.id AS id, u.username AS username
                ORDER BY u.id ASC
                """
            )
            users = [dict(r) for r in users_res]

            id_to_int = {u["id"]: idx for idx, u in enumerate(users)}
            int_to_id = {idx: u["id"] for idx, u in enumerate(users)}

            edges_res = session.run(
                """
                MATCH (a:User { status: 'ACTIVE' })-[:FRIENDS]-(b:User { status: 'ACTIVE' })
                WHERE a.id < b.id AND a.role <> 'ADMIN' AND b.role <> 'ADMIN'
                RETURN a.id AS src, b.id AS dst
                """
            )
            edge_lines = ["# Neo4j live friendship snapshot"]
            for rec in edges_res:
                s = id_to_int.get(rec["src"])
                d = id_to_int.get(rec["dst"])
                if s is not None and d is not None:
                    edge_lines.append(f"{s} {d}")

            events_res = session.run(
                """
                MATCH (u:User)
                WHERE u.role <> 'ADMIN'
                OPTIONAL MATCH (u)-[:LOGGED_AUTH]->(ae:AuthEvent { eventType: 'LOGIN_FAILED' })
                WHERE ae.createdAt >= datetime() - duration({ hours: 24 })
                WITH collect(CASE WHEN ae IS NULL THEN NULL ELSE {
                  event_id: ae.id,
                  actor_id: u.id,
                  event_type: ae.eventType,
                  target_id: 'auth_login',
                  event_ts: toString(ae.createdAt)
                } END) AS authEvs
                MATCH (u2:User)
                WHERE u2.role <> 'ADMIN'
                OPTIONAL MATCH (u2)-[:PERFORMED]->(act:ActivityEvent)
                WHERE act.createdAt >= datetime() - duration({ hours: 24 })
                WITH authEvs, collect(CASE WHEN act IS NULL THEN NULL ELSE {
                  event_id: act.id,
                  actor_id: u2.id,
                  event_type: act.eventType,
                  target_id: coalesce(act.targetId, 'unknown'),
                  event_ts: toString(act.createdAt)
                } END) AS actEvs
                RETURN [e IN authEvs WHERE e IS NOT NULL] + [e IN actEvs WHERE e IS NOT NULL] AS allEvents
                """
            )
            rec = events_res.single()
            events = list(rec["allEvents"]) if rec and rec["allEvents"] else []
    finally:
        driver.close()

    edge_file = snapshot_dir / "neo4j_edges.txt"
    edge_file.write_text("\n".join(edge_lines) + "\n", encoding="utf-8")

    actors = [
        {"actor_id": u["id"], "reference_ts": exported_at}
        for u in users
    ]

    meta = {
        "exported_at": exported_at,
        "edge_file": str(edge_file),
        "user_count": len(users),
        "edge_count": max(len(edge_lines) - 1, 0),
        "event_count": len(events),
        "id_to_int": id_to_int,
        "int_to_id": {str(k): v for k, v in int_to_id.items()},
    }
    (snapshot_dir / "snapshot_meta.json").write_text(
        json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    return {
        "meta": meta,
        "edge_file": edge_file,
        "users": users,
        "actors": actors,
        "events": events,
        "int_to_id": int_to_id,
    }
