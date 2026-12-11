# T-SocialMK — Intelligent Social Network

Hệ thống mạng xã hội thông minh sử dụng **Neo4j** làm cơ sở dữ liệu đồ thị chính và **Apache Spark (PySpark)** cho phân tích dữ liệu lớn theo kiến trúc Medallion (Apache Parquet Snappy), tích hợp 2 bài toán cốt lõi:
1. **Gợi ý kết bạn (Friend Recommendation):** Duyệt đồ thị bậc 2 thời gian thực trên Neo4j (Common Neighbors, Jaccard, Adamic–Adar + Cold-Start) kết hợp mô hình **Logistic Regression** (6 đặc trưng đồ thị).
2. **Phát hiện hành vi bất thường (Account Anomaly Detection):** Quét cửa sổ trượt 1h/24h thời gian thực cho Admin (kèm giải thích tiếng Việt & vòng phản hồi thẩm định) kết hợp **PySpark + Isolation Forest** (13 đặc trưng nhân quả).

---

## 1. Tech Stack

- **Backend (`src/api`):** Node.js, Express 5, TypeScript, Neo4j Driver (`neo4j-driver`), Argon2id, JWT (Access/Refresh Rotation), Zod, Vitest, Supertest.
- **Database:** Neo4j 5.26 Community (Docker).
- **Data Engineering & ML (`analytics`):** Python 3.11+, PySpark 3.5, Apache Parquet (Snappy), Scikit-learn, Pytest (hỗ trợ chạy Docker Linux hoặc `.venv`).
- **Frontend (`src/web`):** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router 7, Recharts, Lucide Icons (kiến trúc Feature-based đồng bộ `package.json` với Backend).

---

## 2. Yêu cầu môi trường

- **Node.js** `>= 20` (khuyến nghị `v22+` / `v24`)
- **Docker Desktop** (chạy Neo4j & tùy chọn chạy PySpark ổn định trên Windows)
- *(Tùy chọn)* **Python 3.11+** & **Java 17/21** nếu muốn chạy `analytics/` trực tiếp bằng `.venv`

---

## 3. Cấu trúc thư mục

```text
.
├── docker-compose.yml        # Neo4j (mặc định) + service PySpark (profile: spark)
├── package.json              # Quản lý chung dependencies & scripts cho src/api và src/web
├── tsconfig.json             # TypeScript Project References (api + web)
├── tsconfig.api.json         # Cấu hình TS cho Backend (Node / nodenext)
├── tsconfig.web.json         # Cấu hình TS cho Frontend (React / bundler)
├── .env.example              # Mẫu biến môi trường
│
├── src/
│   ├── api/                  # Backend Express 5 + TypeScript + Neo4j
│   │   ├── server.ts         # Entry point (verify Neo4j -> init schema -> listen)
│   │   ├── app.ts            # Khởi tạo Express app, middleware & mount routes
│   │   ├── config/           # env, neo4j driver, jwt
│   │   ├── db/neo4j/         # schema.ts (constraints/indexes) & seed.ts (dữ liệu mẫu)
│   │   ├── shared/           # errors, middleware (auth/rbac/validate/rateLimit), utils
│   │   └── modules/          # auth, users, friendships, recommendations, posts,
│   │                         # comments, likes, notifications, reports, admin, research
│   └── web/                  # Frontend Web UI (Feature-based React + Vite + TS + Tailwind)
│       ├── app/              # App.tsx, router.tsx (lazy-load Admin), guards/
│       ├── layouts/          # AuthLayout, UserLayout (Header), AdminLayout (Sidebar)
│       ├── shared/           # api/ (auto-refresh 401), ui/, hooks/, lib/, config/, types/
│       └── features/         # auth, feed, friends, profile, notifications, admin, research
│
├── analytics/                # Phân hệ PySpark Data Engineering & ML (tách môi trường Python riêng)
│   ├── Dockerfile            # Ảnh Linux Python 3.11 + JRE + PySpark
│   ├── requirements.txt
│   ├── config/               # pipeline_config.yaml (seed, hyperparameters, paths)
│   ├── data/                 # raw -> bronze -> silver (+quarantine) -> gold -> output
│   ├── src/                  # etl, features, models, generators, neo4j_io, pipeline.py
│   └── tests/                # Pytest kiểm chứng ETL, cửa sổ nhân quả & tính tái lập
│
├── tests/                    # Vitest Unit & HTTP Integration tests cho Backend
└── be_docs/api/              # Tài liệu API Markdown chi tiết & openapi.yaml
```

---

## 4. Cài đặt & Khởi chạy nhanh

### Bước 1: Cài dependencies & cấu hình `.env`
```powershell
npm install
Copy-Item .env.example .env   # Chỉnh sửa nếu cần
```

### Bước 2: Khởi chạy Neo4j & nạp dữ liệu mẫu
```powershell
docker compose up -d neo4j --wait
npm run seed
```
- **Neo4j Browser:** `http://localhost:7474` (User: `neo4j` / Password mặc định trong `.env`: `tsocialmk_password_123`)

### Bước 3: Chạy đồng thời cả Backend API & Giao diện Web
```powershell
npm run dev
```
- **Giao diện Web (Vite):** `http://localhost:5173`
- **API Base URL:** `http://localhost:3000`
- **Swagger UI (Test trực tiếp trên trình duyệt):** `http://localhost:3000/api-docs`
- **Health Check:** `GET http://localhost:3000/health`

### Tài khoản mẫu (sau khi `npm run seed`)
| Vai trò | Email | Username | Mật khẩu |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@tsocialmk.local` | `admin` | `Admin@123456` |
| **USER** | `minhan@tsocialmk.local` | `minhan` | `User@123456` |
| **USER (Cold-start)** | `newbie@tsocialmk.local` | `newbie_an` | `User@123456` |

---

## 5. Danh sách Scripts thường dùng

### Backend (`src/api`) & Frontend (`src/web`)
| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy song song cả Backend API (`:3000`) và Frontend Web (`:5173`) |
| `npm run dev:api` | Chỉ chạy Backend ở chế độ dev watch (`tsx watch`) |
| `npm run dev:web` | Chỉ chạy Frontend Vite dev server (`http://localhost:5173`) |
| `npm run build` | Biên dịch cả Backend (`dist/api/`) và Frontend (`dist/web/`) |
| `npm run build:api` | Chỉ biên dịch TypeScript Backend (`tsconfig.api.json`) |
| `npm run build:web` | Kiểm tra kiểu (`tsconfig.web.json`) và đóng gói Vite Frontend |
| `npm start` | Chạy bản build production (`node ./dist/api/server.js`) |
| `npm run seed` | Tạo schema constraints/indexes & nạp 18 users, 24 friendships, 6 posts mẫu vào Neo4j |
| `npm test` | Chạy toàn bộ Unit & HTTP Integration tests (Vitest + Supertest) |
| `npm run test:watch` | Chạy Vitest ở chế độ theo dõi liên tục |

### Data Engineering & ML (`analytics/` — chạy qua Docker Spark)
| Lệnh | Mô tả |
| :--- | :--- |
| `npm run analytics:facebook` | Chạy PySpark Medallion ETL + Logistic Regression trên bộ chuẩn **Stanford SNAP Facebook (4.039 đỉnh, 88.234 cạnh)** + Isolation Forest → xuất `research-bundle.json` & lưu trọng số `link-prediction-model.json` |
| `npm run analytics:sync` | Xuất snapshot từ Neo4j thật → áp dụng mô hình đã huấn luyện từ Facebook (`logreg-facebook-6feat-v1`) + Isolation Forest → ghi ngược `[:ML_RECOMMENDED]` & `mlAnomalyScore` vào Neo4j |
| `npm run analytics:all` | Chạy trọn luồng 2 bước: `facebook` → `neo4j-sync` |
| `npm run analytics:synthetic` | Chạy chế độ dự phòng trên đồ thị tổng hợp 48 nút cố định seed |
| `npm run analytics:test` | Chạy bộ kiểm thử tự động `pytest` trong container PySpark |

> Muốn chạy `analytics/` bằng Python `.venv` cục bộ thay vì Docker, xem hướng dẫn tại [analytics/README.md](./analytics/README.md).

### Quy ước kiến trúc Frontend (`src/web`)
- Chiều phụ thuộc một chiều: **`app → layouts → features → shared`** (`shared` không phụ thuộc vào `features`, `layouts` hay `app`; các feature giao tiếp qua file `index.ts` công khai).
- Dùng path alias **`@/`** trỏ tới `src/web/*` (cấu hình tại `tsconfig.web.json` & `vite.config.ts`).
- Tách biệt hoàn toàn khu **User (`UserLayout`)** và **Admin (`AdminLayout` + `Research`, lazy-load qua `/admin/*`)**.

---

## 6. Tài liệu chi tiết

- **Tài liệu API (Request / Response mẫu từng module):** [be_docs/api/README.md](./be_docs/api/README.md)
- **OpenAPI 3.0 Spec:** [be_docs/api/openapi.yaml](./be_docs/api/openapi.yaml)
- **Hướng dẫn PySpark Analytics:** [analytics/README.md](./analytics/README.md)
