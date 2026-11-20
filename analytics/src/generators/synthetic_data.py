from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any


def generate_synthetic_graph_raw(
    output_path: Path,
    num_nodes: int = 48,
    seed: int = 42,
) -> dict[str, Any]:
    """
    Sinh đồ thị mạng xã hội tổng hợp gồm 48 nút, 4 cụm cộng đồng,
    các nút trung tâm bậc cao và cầu nối liên cộng đồng, đồng thời
    cài sẵn một số dòng bẩn (comment, trống, sai định dạng, self-loop, trùng lặp)
    để kiểm chứng quy trình Medallion Silver + Quarantine.
    """
    rng = random.Random(seed)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    community_size = num_nodes // 4
    edges: set[tuple[int, int]] = set()

    # 1. Các cạnh nội cụm (mật độ cao tạo cấu trúc tam giác rõ nét)
    for c in range(4):
        start = c * community_size
        members = list(range(start, start + community_size))
        hub = members[0]
        for m in members[1:]:
            if rng.random() < 0.72:
                edges.add((min(hub, m), max(hub, m)))
        for i in range(len(members)):
            for j in range(i + 1, len(members)):
                if rng.random() < 0.34:
                    edges.add((members[i], members[j]))

    # 2. Các cạnh cầu nối liên cộng đồng
    for c in range(4):
        next_c = (c + 1) % 4
        for _ in range(4):
            u = c * community_size + rng.randrange(community_size)
            v = next_c * community_size + rng.randrange(community_size)
            if u != v:
                edges.add((min(u, v), max(u, v)))

    sorted_edges = sorted(edges)

    raw_lines: list[str] = [
        "# Weylume Synthetic Social Graph Raw Edge List",
        "",
    ]
    for u, v in sorted_edges:
        raw_lines.append(f"{u} {v}")

    # Cố tình chèn dòng trùng lặp/đảo chiều & dòng lỗi để kiểm chứng tầng Silver/Quarantine
    dirty_samples = [
        f"{sorted_edges[0][1]} {sorted_edges[0][0]}",  # reversed duplicate -> dedup in Silver
        f"{sorted_edges[1][0]} {sorted_edges[1][1]}",  # exact duplicate -> dedup in Silver
        "5 5",                                          # self-loop -> Quarantine
        "abc 12",                                       # malformed non-int -> Quarantine
        "7",                                            # missing column -> Quarantine
        "-1 9",                                         # negative node id -> Quarantine
    ]
    raw_lines.extend(dirty_samples)

    output_path.write_text("\n".join(raw_lines) + "\n", encoding="utf-8")

    return {
        "raw_file": str(output_path),
        "unique_clean_edges": len(sorted_edges),
        "total_raw_lines": len(raw_lines),
        "injected_duplicates": 2,
        "injected_quarantine_candidates": 6,  # comment + blank + 4 invalid rows
    }


def generate_synthetic_behavior_events(
    seed: int = 42,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Sinh tập sự kiện hành vi 224 tác nhân tách biệt hoàn toàn theo danh tính & khung thời gian
    cách nhau 48 giờ:
      - train: 96 normal (unsupervised)
      - val  : 64 (29 normal + 35 anomaly)
      - test : 64 (26 normal + 38 anomaly)
    Bao gồm 10 tác nhân có lịch sử trống để kiểm chứng điều kiện biên.
    """
    rng = random.Random(seed)
    base_time = datetime(2026, 10, 1, 12, 0, 0, tzinfo=timezone.utc)

    split_specs = [
        ("train", base_time, 96, 0),
        ("val", base_time + timedelta(hours=48), 29, 35),
        ("test", base_time + timedelta(hours=96), 26, 38),
    ]

    scenarios = ["BRUTE_FORCE", "FRIEND_SPAM", "CONTENT_SPAM", "BURST_INTERACTION"]
    actors: list[dict[str, Any]] = []
    events: list[dict[str, Any]] = []
    actor_counter = 1
    event_counter = 1

    def add_event(actor_id: str, event_type: str, target_id: str, ts: datetime) -> None:
        nonlocal event_counter
        events.append(
            {
                "event_id": f"evt_{event_counter:06d}",
                "actor_id": actor_id,
                "event_type": event_type,
                "target_id": target_id,
                "event_ts": ts.isoformat(),
            }
        )
        event_counter += 1

    for split_name, ref_time, n_normal, n_anomaly in split_specs:
        # Normal actors (gồm một số actor lịch sử trống)
        empty_quota = 4 if split_name == "train" else 3
        for idx in range(n_normal):
            actor_id = f"actor_{actor_counter:04d}"
            actor_counter += 1
            actors.append(
                {
                    "actor_id": actor_id,
                    "split": split_name,
                    "reference_ts": ref_time.isoformat(),
                    "is_anomaly": 0,
                    "scenario": "NORMAL_EMPTY" if idx < empty_quota else "NORMAL",
                }
            )
            if idx < empty_quota:
                continue

            # Hoạt động bình thường phân bố tự nhiên từ 0..10 sự kiện trong 23h trước
            num_prior = rng.randint(0, 10)
            for _ in range(num_prior):
                mins_ago = rng.randint(65, 23 * 60)
                ev_type = rng.choices(
                    ["POST_LIKED", "COMMENT_CREATED", "POST_CREATED", "FRIEND_REQUEST_SENT", "LOGIN_FAILED"],
                    weights=[50, 26, 12, 10, 2],
                )[0]
                add_event(
                    actor_id,
                    ev_type,
                    f"tgt_{rng.randint(1, 15)}",
                    ref_time - timedelta(minutes=mins_ago),
                )

            # 0..2 sự kiện nhẹ trong 1h gần nhất (gồm tỷ lệ nhỏ gõ nhầm mật khẩu bình thường)
            num_recent = rng.choices([0, 1, 2], weights=[55, 33, 12])[0]
            for _ in range(num_recent):
                mins_ago = rng.randint(2, 58)
                ev_type = rng.choices(
                    ["POST_LIKED", "COMMENT_CREATED", "POST_CREATED", "FRIEND_REQUEST_SENT", "LOGIN_FAILED"],
                    weights=[48, 22, 12, 10, 8],
                )[0]
                add_event(
                    actor_id,
                    ev_type,
                    "auth_login" if ev_type == "LOGIN_FAILED" else f"tgt_{rng.randint(1, 8)}",
                    ref_time - timedelta(minutes=mins_ago),
                )

        # Anomaly actors chia đều theo 4 kịch bản tấn công
        for idx in range(n_anomaly):
            actor_id = f"actor_{actor_counter:04d}"
            actor_counter += 1
            scenario = scenarios[idx % len(scenarios)]
            actors.append(
                {
                    "actor_id": actor_id,
                    "split": split_name,
                    "reference_ts": ref_time.isoformat(),
                    "is_anomaly": 1,
                    "scenario": scenario,
                }
            )

            # Một ít hoạt động nền trong 23h trước
            for _ in range(rng.randint(1, 5)):
                mins_ago = rng.randint(90, 22 * 60)
                add_event(
                    actor_id,
                    "POST_LIKED",
                    f"tgt_{rng.randint(1, 10)}",
                    ref_time - timedelta(minutes=mins_ago),
                )

            if scenario == "BRUTE_FORCE":
                for k in range(rng.randint(9, 18)):
                    add_event(
                        actor_id,
                        "LOGIN_FAILED",
                        "auth_login",
                        ref_time - timedelta(minutes=rng.randint(1, 50)),
                    )
            elif scenario == "FRIEND_SPAM":
                count = rng.randint(12, 22)
                for k in range(count):
                    add_event(
                        actor_id,
                        "FRIEND_REQUEST_SENT",
                        f"user_victim_{k:03d}",
                        ref_time - timedelta(minutes=rng.randint(1, 55)),
                    )
            elif scenario == "CONTENT_SPAM":
                for k in range(rng.randint(6, 11)):
                    add_event(
                        actor_id,
                        "POST_CREATED",
                        f"spam_post_{k:03d}",
                        ref_time - timedelta(minutes=rng.randint(1, 55)),
                    )
                for k in range(rng.randint(12, 20)):
                    add_event(
                        actor_id,
                        "COMMENT_CREATED",
                        f"spam_target_{k % 10}",
                        ref_time - timedelta(minutes=rng.randint(1, 55)),
                    )
            else:  # BURST_INTERACTION
                for k in range(rng.randint(18, 30)):
                    ev_type = rng.choice(
                        ["POST_LIKED", "COMMENT_CREATED", "FRIEND_REQUEST_SENT", "POST_CREATED"]
                    )
                    add_event(
                        actor_id,
                        ev_type,
                        f"burst_tgt_{k:03d}",
                        ref_time - timedelta(minutes=rng.randint(1, 45)),
                    )

    return actors, events
