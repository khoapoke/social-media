# Weylume Analytics — Phân hệ PySpark Big Data & Machine Learning

Thư mục này chứa toàn bộ quy trình xử lý dữ liệu lớn bằng **Apache Spark (PySpark)**, lưu trữ cột **Apache Parquet (Snappy)** theo kiến trúc **Medallion (Bronze → Silver + Quarantine → Gold)** và 2 mô hình học máy:
1. **Link Prediction (Gợi ý kết bạn):** 6 đặc trưng đồ thị + Logistic Regression (L2) so sánh với baseline Common Neighbors.
2. **Anomaly Detection (Phát hiện tài khoản bất thường):** 13 đặc trưng cửa sổ trượt nhân quả 1h/24h tính bằng PySpark + Isolation Forest (200 cây).

## Cách 1: Chạy qua Docker (Khuyến nghị trên Windows — tránh lỗi Hadoop `winutils.exe`)

Từ thư mục gốc `be/`:

```powershell
# 1. Đảm bảo Neo4j đang chạy
docker compose up -d neo4j --wait

# 2. Chạy pipeline nghiên cứu tổng hợp (tái lập 100%, xuất research-bundle.json)
docker compose --profile spark run --rm analytics python -m src.pipeline --mode synthetic

# 3. Đồng bộ dữ liệu thật từ Neo4j -> PySpark -> ghi ngược :ML_RECOMMENDED & mlAnomalyScore về Neo4j
docker compose --profile spark run --rm analytics python -m src.pipeline --mode neo4j-sync

# 4. Hoặc chạy cả 2 chế độ cùng lúc
docker compose --profile spark run --rm analytics python -m src.pipeline --mode all

# 5. Chạy kiểm thử tự động Pytest
docker compose --profile spark run --rm analytics pytest -v
```

## Cách 2: Chạy bằng Python Virtual Environment cục bộ (`.venv`)

> Lưu ý: PySpark 3.5 tương thích tốt nhất với Python 3.11/3.12 và Java 17/21. Trên Windows cần biến môi trường `HADOOP_HOME` có `winutils.exe` nếu ghi Parquet cục bộ.

```powershell
cd analytics
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m src.pipeline --mode synthetic
pytest -v
```
