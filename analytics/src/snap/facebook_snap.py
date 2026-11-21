from __future__ import annotations

import gzip
import hashlib
import urllib.request
from pathlib import Path
from typing import Any

FACEBOOK_SNAP_URL = "https://snap.stanford.edu/data/facebook_combined.txt.gz"


def _file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_facebook_dataset(
    raw_dir: Path,
    url: str = FACEBOOK_SNAP_URL,
) -> dict[str, Any]:
    """
    Bảo đảm bộ dữ liệu Stanford SNAP Social Circles: Facebook (facebook_combined.txt)
    sẵn sàng trong thư mục raw/. Nếu chưa có sẽ tự động tải bản nén .gz và giải nén.
    """
    raw_dir.mkdir(parents=True, exist_ok=True)
    txt_path = raw_dir / "facebook_combined.txt"
    gz_path = raw_dir / "facebook_combined.txt.gz"

    downloaded = False
    if not txt_path.exists():
        if not gz_path.exists():
            urllib.request.urlretrieve(url, gz_path)
            downloaded = True
        raw_bytes = gzip.decompress(gz_path.read_bytes())
        txt_path.write_bytes(raw_bytes)

    line_count = sum(1 for _ in txt_path.open("r", encoding="utf-8"))
    return {
        "dataset_id": "facebook_snap",
        "dataset_label": "Stanford SNAP Social Circles: Facebook",
        "source_url": url,
        "raw_file": str(txt_path),
        "downloaded": downloaded,
        "byte_size": txt_path.stat().st_size,
        "line_count": line_count,
        "raw_sha256": _file_sha256(txt_path),
    }
