# 05. Admin & Real-time Anomaly Detection API (`/api/v1/admin`)

> **Phân quyền bắt buộc:** Toàn bộ endpoint dưới đây yêu cầu tài khoản có vai trò **`ADMIN`** (ví dụ đăng nhập `admin@weylume.local` / `Admin@123456`). Tài khoản `USER` thường gọi vào sẽ bị chặn **`403 FORBIDDEN`**.

---

## A. Dashboard Tổng quan

### 1. `GET /api/v1/admin/overview`
Lấy số liệu KPI toàn hệ thống kết hợp kết quả quét bất thường thời gian thực.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "counters": {
      "totalUsers": 18,
      "activeUsers": 18,
      "suspendedUsers": 0,
      "bannedUsers": 0,
      "activePosts": 6,
      "hiddenPosts": 0,
      "pendingReports": 0,
      "activityEvents24h": 4,
      "failedLogins24h": 0
    },
    "anomalySummary": {
      "scannedAccounts": 18,
      "highRiskCount": 0,
      "suspiciousCount": 0,
      "normalCount": 18,
      "topFlagged": []
    },
    "scannedAt": "2026-11-20T07:28:00.000Z"
  }
}
```

---

## B. Quản lý Tài khoản & Người dùng

### 2. `GET /api/v1/admin/users?q=&role=&status=&limit=30&offset=0`
Liệt kê, tìm kiếm và lọc danh sách tài khoản.
- `role`: `"USER" | "ADMIN"` (optional)
- `status`: `"ACTIVE" | "SUSPENDED" | "BANNED"` (optional)

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "00000000-0000-4000-8000-000000000002",
      "email": "minhan@weylume.local",
      "username": "minhan",
      "displayName": "Nguyễn Minh An",
      "role": "USER",
      "status": "ACTIVE",
      "suspendedUntil": null,
      "friendCount": 3,
      "postCount": 1,
      "pendingReportCount": 0,
      "mlAnomalyScore": 0.0,
      "mlAnomalyFlag": false,
      "createdAt": "2026-11-20T06:28:00.000Z"
    }
  ]
}
```

---

### 3. `GET /api/v1/admin/users/:userId`
Xem hồ sơ chi tiết quản trị của 1 tài khoản, bao gồm: `activeSessionCount`, 15 `recentAuthEvents`, 20 `recentActivityEvents`, và lịch sử `anomalyReviews`.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "email": "minhan@weylume.local",
    "username": "minhan",
    "displayName": "Nguyễn Minh An",
    "bio": "...",
    "interests": ["bigdata", "neo4j", "pyspark"],
    "role": "USER",
    "status": "ACTIVE",
    "suspendedUntil": null,
    "mlAnomalyScore": 0.0,
    "mlAnomalyFlag": false,
    "mlScoredAt": "2026-11-20T07:14:33.883Z",
    "createdAt": "2026-11-20T06:28:00.000Z",
    "friendCount": 3,
    "postCount": 1,
    "activeSessionCount": 1,
    "recentAuthEvents": [],
    "recentActivityEvents": [],
    "anomalyReviews": []
  }
}
```

---

### 4. `PATCH /api/v1/admin/users/:userId/status`
Khóa tạm thời (`SUSPENDED`), khóa vĩnh viễn (`BANNED`) hoặc mở khóa (`ACTIVE`). Khi khóa, tự động thu hồi toàn bộ phiên đăng nhập của user đó và ghi `:AuditLog`.

**Request Body:**
```json
{
  "status": "SUSPENDED",
  "suspendHours": 24,
  "reason": "Phát hiện hành vi dò mật khẩu bất thường"
}
```
> Để mở khóa lại: `{ "status": "ACTIVE", "reason": "Đã xác minh chủ tài khoản" }`.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "userId": "00000000-0000-4000-8000-000000000007",
    "status": "SUSPENDED",
    "suspendedUntil": "2026-11-21T07:30:00.000Z"
  },
  "message": "Đã cập nhật trạng thái tài khoản"
}
```

---

### 5. `POST /api/v1/admin/users/:userId/force-logout`
Ép thu hồi toàn bộ phiên đăng nhập đang hoạt động của user (không khóa tài khoản).

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "userId": "00000000-0000-4000-8000-000000000007",
    "revokedCount": 1
  },
  "message": "Đã thu hồi toàn bộ phiên đăng nhập của người dùng"
}
```

---

### 6. `PATCH /api/v1/admin/users/:userId/role`
Thay đổi vai trò `USER` ↔ `ADMIN` (admin không thể tự hạ quyền chính mình).

**Request Body:**
```json
{
  "role": "ADMIN",
  "reason": "Cấp quyền kiểm duyệt nội dung"
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "userId": "...", "role": "ADMIN" },
  "message": "Đã cập nhật vai trò người dùng"
}
```

---

## C. Quản lý Bài viết & Kiểm duyệt Báo cáo

### 7. `GET /api/v1/admin/posts?q=&status=&onlyReported=false&limit=30&offset=0`
Xem toàn bộ bài viết kèm số báo cáo đang chờ (`pendingReportCount`).

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "10000000-0000-4000-8000-000000000001",
      "content": "Vừa dựng xong cơ sở dữ liệu đồ thị Neo4j...",
      "visibility": "PUBLIC",
      "status": "ACTIVE",
      "likeCount": 0,
      "commentCount": 0,
      "pendingReportCount": 1,
      "createdAt": "2026-11-20T00:28:00.000Z",
      "author": {
        "id": "00000000-0000-4000-8000-000000000002",
        "username": "minhan",
        "displayName": "Nguyễn Minh An",
        "status": "ACTIVE"
      }
    }
  ]
}
```

---

### 8. `PATCH /api/v1/admin/posts/:postId/status`
Ẩn (`HIDDEN`), xóa (`DELETED`) hoặc khôi phục (`ACTIVE`) bài viết.

**Request Body:**
```json
{
  "status": "HIDDEN",
  "reason": "Vi phạm quy định chống spam"
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "postId": "...", "status": "HIDDEN" },
  "message": "Đã cập nhật trạng thái bài viết"
}
```

---

### 9. `GET /api/v1/admin/reports?status=PENDING&targetType=&limit=30&offset=0`
Lấy hàng đợi báo cáo vi phạm (ưu tiên `PENDING` lên đầu).

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "7a6b5c4d-...",
      "targetType": "POST",
      "targetId": "10000000-0000-4000-8000-000000000001",
      "reason": "SPAM",
      "description": "Spam nội dung",
      "status": "PENDING",
      "resolutionNote": null,
      "createdAt": "2026-11-20T07:25:00.000Z",
      "reporter": {
        "id": "00000000-0000-4000-8000-000000000003",
        "username": "thanhbinh",
        "displayName": "Trần Thanh Bình"
      },
      "targetPreview": {
        "content": "Vừa dựng xong cơ sở dữ liệu đồ thị Neo4j...",
        "status": "ACTIVE"
      }
    }
  ]
}
```

---

### 10. `PATCH /api/v1/admin/reports/:reportId`
Xử lý báo cáo vi phạm (`RESOLVED` hoặc `DISMISSED`), có tùy chọn ẩn ngay bài viết bị báo cáo (`hideTargetPost: true`).

**Request Body:**
```json
{
  "status": "RESOLVED",
  "resolutionNote": "Đã xác nhận spam và ẩn bài viết",
  "hideTargetPost": true
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "reportId": "...", "status": "RESOLVED" },
  "message": "Đã xử lý báo cáo vi phạm"
}
```

---

## D. Giám sát Tài khoản Bất thường, Thẩm định & Demo Simulator

### 11. `GET /api/v1/admin/anomalies?filter=all&limit=50`
Quét toàn bộ tài khoản trên cửa sổ trượt 1h & 24h trực tiếp trên Neo4j, tính điểm rủi ro `[0.00 - 1.00]`, kết hợp `mlAnomalyScore` từ PySpark Isolation Forest và sinh danh sách lý do tiếng Việt tường minh.

**Query Params:**
- `filter`: `"all"` (tất cả), `"flagged"` (`SUSPICIOUS` + `HIGH_RISK`), hoặc `"high_risk"` (`>= 0.70`)
- `limit`: 1–200 (default `50`)

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "summary": {
      "scannedAccounts": 18,
      "highRiskCount": 1,
      "suspiciousCount": 0,
      "normalCount": 17
    },
    "items": [
      {
        "user": {
          "id": "00000000-0000-4000-8000-000000000007",
          "email": "ducanh@weylume.local",
          "username": "ducanh",
          "displayName": "Vũ Đức Anh",
          "role": "USER",
          "status": "ACTIVE",
          "suspendedUntil": null
        },
        "metrics": {
          "failedLogins1h": 12,
          "failedLogins24h": 12,
          "friendRequests1h": 0,
          "friendRequests24h": 0,
          "distinctFriendTargets1h": 0,
          "posts1h": 0,
          "posts24h": 0,
          "comments1h": 0,
          "comments24h": 0,
          "distinctCommentTargets1h": 0,
          "likes1h": 0,
          "likes24h": 0,
          "pendingReportsCount": 0,
          "mlAnomalyScore": 0.0,
          "mlAnomalyFlag": false
        },
        "evaluation": {
          "realtimeScore": 1,
          "mlAnomalyScore": 0,
          "mlAnomalyFlag": false,
          "finalScore": 1,
          "riskLevel": "HIGH_RISK",
          "riskLabelVi": "Cảnh báo cao",
          "totalEvents1h": 12,
          "totalEvents24h": 12,
          "burstRatio": 12,
          "reasons": [
            "Đăng nhập thất bại liên tiếp 12 lần trong 1 giờ qua (12 lần/24h)",
            "Cường độ tương tác tăng đột biến gấp 12.0 lần so với mức trung bình 23 giờ trước (12 sự kiện/1h)"
          ],
          "signals": {
            "bruteForce": 1,
            "friendSpam": 0,
            "contentSpam": 0,
            "burstActivity": 0.85,
            "communityReports": 0
          }
        },
        "mlScoredAt": "2026-11-20T07:14:33.883Z",
        "latestReview": null
      }
    ],
    "scannedAt": "2026-11-20T07:30:00.000Z"
  }
}
```

---

### 12. `POST /api/v1/admin/anomalies/:userId/review`
Vòng phản hồi quản trị (Human-in-the-loop): lưu thẩm định `CONFIRMED_ANOMALY` hoặc `FALSE_POSITIVE` vào nút `:AnomalyReview`, kèm tùy chọn khóa nhanh.

**Request Body:**
```json
{
  "verdict": "CONFIRMED_ANOMALY",
  "note": "Xác nhận tấn công dò mật khẩu từ IP lạ",
  "action": "SUSPEND_24H"
}
```
> `action`: `"NONE"` (mặc định), `"SUSPEND_24H"`, hoặc `"BAN"`.

**Response `201 Created`:**
```json
{
  "success": true,
  "data": {
    "reviewId": "c9d8e7f6-...",
    "userId": "00000000-0000-4000-8000-000000000007",
    "verdict": "CONFIRMED_ANOMALY",
    "action": "SUSPEND_24H"
  },
  "message": "Đã lưu kết quả thẩm định cảnh báo bất thường"
}
```

---

### 13. `POST /api/v1/admin/simulate-attack` *(Chỉ bật ở dev/test)*
Mô phỏng nhanh 1 trong 4 kịch bản hành vi bất thường cho 1 tài khoản để test & demo trực tiếp trước giảng viên.

**Request Body:**
```json
{
  "userId": "00000000-0000-4000-8000-000000000007",
  "scenario": "BRUTE_FORCE",
  "intensity": 15
}
```
> - `scenario`: `"BRUTE_FORCE" | "FRIEND_SPAM" | "CONTENT_SPAM" | "BURST_INTERACTION"`
> - `intensity`: 5–50 (mặc định `15`)

**Response `201 Created`:**
```json
{
  "success": true,
  "data": {
    "userId": "00000000-0000-4000-8000-000000000007",
    "scenario": "BRUTE_FORCE",
    "injectedEvents": 15
  },
  "message": "Đã tạo dữ liệu mô phỏng hành vi bất thường"
}
```

---

### 14. `DELETE /api/v1/admin/simulate-attack` *(Chỉ bật ở dev/test)*
Xóa sạch toàn bộ sự kiện mô phỏng (`isSimulated: true`) sau khi test/demo xong.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "deletedEvents": 15 },
  "message": "Đã dọn sạch toàn bộ sự kiện mô phỏng"
}
```

---

## E. Nhật ký Kiểm toán Quản trị

### 15. `GET /api/v1/admin/audit-logs?limit=50&offset=0`
Xem toàn bộ lịch sử thao tác quản trị (`USER_STATUS_*`, `POST_STATUS_*`, `REPORT_*`, `ANOMALY_REVIEW_*`, `SIMULATE_*`).

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "e1f2a3b4-...",
      "action": "SIMULATE_BRUTE_FORCE",
      "targetType": "USER",
      "targetId": "00000000-0000-4000-8000-000000000007",
      "reason": "Mô phỏng kịch bản BRUTE_FORCE (15 sự kiện) phục vụ kiểm thử/demo",
      "metadataJson": "{\"userId\":\"...\",\"scenario\":\"BRUTE_FORCE\",\"intensity\":15}",
      "createdAt": "2026-11-20T07:30:00.000Z",
      "admin": {
        "id": "00000000-0000-4000-8000-000000000001",
        "username": "admin",
        "displayName": "Quản trị viên Weylume"
      }
    }
  ]
}
```
