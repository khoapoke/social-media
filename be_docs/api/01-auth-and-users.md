# 01. Health, Auth & Users API

---

## A. System Health

### `GET /health`
Kiểm tra trạng thái máy chủ và kết nối tới Neo4j. Không cần đăng nhập.

**Response `200 OK`:**
```json
{
  "success": true,
  "service": "weylume-backend",
  "database": "neo4j:connected",
  "timestamp": "2026-11-20T07:15:00.000Z"
}
```

**Response `503 Service Unavailable`** (nếu Neo4j bị tắt):
```json
{
  "success": false,
  "service": "weylume-backend",
  "database": "neo4j:disconnected",
  "timestamp": "2026-11-20T07:15:00.000Z"
}
```

---

## B. Auth (`/api/v1/auth`)

### 1. `POST /api/v1/auth/register`
Đăng ký tài khoản mới, tự tạo `:AuthEvent(REGISTER)` và `:Session`, đồng thời set cookie `accessToken` + `refreshToken`.

**Request Body:**
```json
{
  "email": "testuser@weylume.local",
  "username": "test_user01",
  "password": "Password@123",
  "displayName": "Nguyễn Văn Thử"
}
```
> Ràng buộc: `username` chỉ gồm chữ cái, số, `_` (3–32 ký tự); `password` tối thiểu 8 ký tự; `displayName` 2–80 ký tự.

**Response `201 Created`:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "5b7c8e12-1a2b-4c3d-8e4f-1234567890ab",
      "email": "testuser@weylume.local",
      "username": "test_user01",
      "displayName": "Nguyễn Văn Thử",
      "bio": "",
      "avatarUrl": null,
      "interests": [],
      "role": "USER",
      "status": "ACTIVE",
      "createdAt": "2026-11-20T07:15:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "sessionId": "8f2a9c01-..."
  }
}
```
**Lỗi thường gặp:** `400 BAD_REQUEST` (sai định dạng), `409 CONFLICT` (trùng email hoặc username).

---

### 2. `POST /api/v1/auth/login`
Đăng nhập bằng **email hoặc username**.
- Nếu sai mật khẩu: tự ghi `:AuthEvent(LOGIN_FAILED)` vào Neo4j (phục vụ phát hiện brute-force).
- Nếu tài khoản đang `SUSPENDED` hoặc `BANNED`: trả về `403 FORBIDDEN`.

**Request Body:**
```json
{
  "identifier": "minhan",
  "password": "User@123456"
}
```
*(hoặc `"identifier": "admin@weylume.local"`, `"password": "Admin@123456"`)*

**Response `200 OK`:** Cấu trúc giống `POST /register`.
**Lỗi thường gặp:** `401 UNAUTHORIZED` (sai thông tin), `403 FORBIDDEN` (tài khoản bị khóa/đình chỉ).

---

### 3. `POST /api/v1/auth/refresh`
Quay vòng cặp `accessToken` & `refreshToken` (token rotation). Nhận `refreshToken` qua JSON body hoặc cookie `refreshToken`. Nếu phát hiện dùng lại refresh token cũ đã quay vòng, server tự thu hồi phiên đó.

**Request Body:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response `200 OK`:** Trả về `user`, `accessToken` mới, `refreshToken` mới và `sessionId`.

---

### 4. `GET /api/v1/auth/me` *(Cần đăng nhập)*
Lấy thông tin tài khoản hiện tại.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "email": "minhan@weylume.local",
    "username": "minhan",
    "displayName": "Nguyễn Minh An",
    "bio": "Sinh viên Khoa học Dữ liệu, đam mê Apache Spark và đồ thị Neo4j.",
    "avatarUrl": null,
    "interests": ["bigdata", "neo4j", "pyspark"],
    "role": "USER",
    "status": "ACTIVE",
    "createdAt": "2026-11-20T06:28:00.000Z"
  }
}
```

---

### 5. `POST /api/v1/auth/logout` *(Cần đăng nhập)*
Thu hồi phiên hiện tại, xóa cookie và ghi `:AuthEvent(LOGOUT)`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đăng xuất thành công"
}
```

---

### 6. `POST /api/v1/auth/logout-all` *(Cần đăng nhập)*
Đăng xuất khỏi tất cả thiết bị đang hoạt động.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "revokedCount": 2 },
  "message": "Đã đăng xuất khỏi tất cả thiết bị"
}
```

---

### 7. `PATCH /api/v1/auth/change-password` *(Cần đăng nhập)*
Đổi mật khẩu và tự động thu hồi toàn bộ các phiên đăng nhập khác (giữ lại phiên hiện tại).

**Request Body:**
```json
{
  "currentPassword": "User@123456",
  "newPassword": "NewPassword@123"
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đổi mật khẩu thành công. Các phiên đăng nhập khác đã bị thu hồi."
}
```

---

### 8. `GET /api/v1/auth/sessions` *(Cần đăng nhập)*
Liệt kê các phiên đăng nhập đang còn hiệu lực của người dùng.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "8f2a9c01-...",
      "userAgent": "PostmanRuntime/7.40.0",
      "ipAddress": "::1",
      "createdAt": "2026-11-20T07:15:00.000Z",
      "expiresAt": "2026-11-27T07:15:00.000Z",
      "isCurrent": true
    }
  ]
}
```

---

### 9. `DELETE /api/v1/auth/sessions/:sessionId` *(Cần đăng nhập)*
Thu hồi một phiên đăng nhập cụ thể theo UUID `sessionId`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã thu hồi phiên đăng nhập"
}
```

---

## C. Users (`/api/v1/users`) — *Tất cả đều cần đăng nhập*

### 1. `GET /api/v1/users?q=nguyen%20minh&limit=20&offset=0`
Tìm kiếm thành viên theo tên hiển thị hoặc username (hỗ trợ **tiếng Việt không dấu**, tự động ẩn người đã chặn nhau).

**Query Params:**
- `q` (string, optional, default `""`) — ví dụ `q=thao vy` tìm ra `Đặng Thảo Vy`
- `limit` (1–50, default `20`), `offset` (>= 0, default `0`)

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "00000000-0000-4000-8000-000000000008",
      "username": "thao_vy",
      "displayName": "Đặng Thảo Vy",
      "bio": "UI/UX Designer thích tối giản và màu pastel.",
      "avatarUrl": null,
      "interests": ["design", "react", "photography"],
      "mutualFriendCount": 0,
      "relationshipStatus": "NONE"
    }
  ]
}
```
> `relationshipStatus` nhận một trong các giá trị: `"SELF" | "FRIENDS" | "PENDING_SENT" | "PENDING_RECEIVED" | "BLOCKED_BY_ME" | "NONE"`.

---

### 2. `GET /api/v1/users/:userId`
Xem hồ sơ chi tiết của một người dùng kèm số bạn bè, số bài viết, số bạn chung và trạng thái quan hệ.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "username": "thanhbinh",
    "displayName": "Trần Thanh Bình",
    "bio": "Backend Developer thích TypeScript và hệ thống phân tán.",
    "avatarUrl": null,
    "interests": ["bigdata", "typescript", "backend"],
    "role": "USER",
    "status": "ACTIVE",
    "friendCount": 4,
    "postCount": 0,
    "mutualFriendCount": 1,
    "relationshipStatus": "FRIENDS",
    "createdAt": "2026-11-20T06:28:00.000Z"
  }
}
```

---

### 3. `PATCH /api/v1/users/me/profile`
Cập nhật hồ sơ cá nhân (ít nhất 1 trường). Tự động cập nhật `searchNormalized` khi đổi `displayName`.

**Request Body:**
```json
{
  "displayName": "Nguyễn Minh An (BigData)",
  "bio": "Đang test API Weylume trên Neo4j",
  "avatarUrl": "https://example.com/avatar.png",
  "interests": ["neo4j", "pyspark", "machine-learning"]
}
```

**Response `200 OK`:** Trả về đối tượng `UserProfileView` đã cập nhật.

---

### 4. `POST /api/v1/users/:userId/block`
Chặn người dùng (tạo cạnh `[:BLOCKED]`, đồng thời tự động hủy kết bạn và hủy lời mời đang chờ giữa 2 người).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã chặn người dùng"
}
```

---

### 5. `DELETE /api/v1/users/:userId/block`
Bỏ chặn người dùng.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã bỏ chặn người dùng"
}
```

---

### 6. `GET /api/v1/users/me/blocked`
Xem danh sách những người dùng mình đã chặn.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "00000000-0000-4000-8000-000000000010",
      "username": "ngoclan",
      "displayName": "Đỗ Ngọc Lan",
      "avatarUrl": null,
      "blockedAt": "2026-11-20T07:20:00.000Z"
    }
  ]
}
```

---

### 7. `GET /api/v1/users/me/security-logs?limit=20`
Xem nhật ký xác thực (`:AuthEvent`) gần đây của chính mình và cảnh báo nếu có từ 5 lần đăng nhập thất bại trở lên trong 24h.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "logs": [
      {
        "id": "a1b2c3d4-...",
        "eventType": "LOGIN_SUCCESS",
        "ipAddress": "::1",
        "userAgent": "PostmanRuntime/7.40.0",
        "createdAt": "2026-11-20T07:16:00.000Z"
      }
    ],
    "failedLoginsLast24h": 0,
    "warning": null
  }
}
```
