from __future__ import annotations

import math
from collections import defaultdict
from typing import Iterable

import numpy as np

GRAPH_FEATURE_NAMES = [
    "common_neighbors",
    "jaccard",
    "adamic_adar",
    "resource_allocation",
    "sum_degrees",
    "prod_degrees",
]


def build_adjacency(
    nodes: Iterable[int],
    edges: Iterable[tuple[int, int]],
) -> dict[int, set[int]]:
    adj: dict[int, set[int]] = {int(n): set() for n in nodes}
    for u, v in edges:
        u_i, v_i = int(u), int(v)
        if u_i == v_i:
            continue
        adj.setdefault(u_i, set()).add(v_i)
        adj.setdefault(v_i, set()).add(u_i)
    return adj


def compute_pair_features(
    adj: dict[int, set[int]],
    u: int,
    v: int,
) -> list[float]:
    """
    Tính 6 đặc trưng cấu trúc đồ thị cục bộ theo Mục 2.4 báo cáo:
      1. Common Neighbors (CN)
      2. Jaccard Coefficient
      3. Adamic-Adar Index (AA)
      4. Resource Allocation Index (RA)
      5. Sum of Degrees (k_u + k_v)
      6. Product of Degrees (k_u * k_v)
    """
    nu = adj.get(u, set())
    nv = adj.get(v, set())
    ku = len(nu)
    kv = len(nv)

    common = nu.intersection(nv)
    cn = float(len(common))
    union_len = ku + kv - len(common)
    jaccard = cn / float(union_len) if union_len > 0 else 0.0

    aa = 0.0
    ra = 0.0
    for w in common:
        kw = len(adj.get(w, set()))
        if kw > 1:
            aa += 1.0 / math.log(kw)
        if kw > 0:
            ra += 1.0 / float(kw)

    return [
        cn,
        jaccard,
        aa,
        ra,
        float(ku + kv),
        float(ku * kv),
    ]


def build_feature_matrix(
    adj: dict[int, set[int]],
    pairs: list[tuple[int, int]],
) -> np.ndarray:
    if not pairs:
        return np.zeros((0, len(GRAPH_FEATURE_NAMES)), dtype=np.float64)
    return np.array([compute_pair_features(adj, u, v) for u, v in pairs], dtype=np.float64)


def group_positive_targets_by_node(
    positive_edges: Iterable[tuple[int, int]],
) -> dict[int, set[int]]:
    targets: dict[int, set[int]] = defaultdict(set)
    for u, v in positive_edges:
        targets[int(u)].add(int(v))
        targets[int(v)].add(int(u))
    return dict(targets)
