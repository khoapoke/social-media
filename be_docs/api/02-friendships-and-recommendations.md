# 02. Friendships & Friend Recommendations API

*Tất cả endpoint trong tài liệu này yêu cầu đăng nhập (`Authorization: Bearer <accessToken>` hoặc Cookie).*

---

## A. Friendships (`/api/v1/friendships`)

Quản lý kết bạn thông qua nút kiểm soát cặp `:FriendPair { pairKey }` (chống race-condition) và cạnh `[:FRIENDS]` trên đồ thị Neo4j.

### 1. `GET /api/v1/friendships?limit=30&offset=0`
Lấy danh sách bạn bè hiện tại của tôi.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "00000000-0000-4000-8000-000000000003",
      "username": "thanhbinh",
      "displayName": "Trần Thanh Bình",
      "bio": "Backend Developer thích TypeScript và hệ thống phân tán.",
      "avatarUrl": null,
      "interests": ["bigdata", "typescript", "backend"],
      "mutualFriendCount": 1,
      "since": "2026-11-18T06:28:00.000Z"
    }
  ]
}
```

---

### 2. `GET /api/v1/friendships/requests/incoming`
Danh sách lời mời kết bạn đang gửi **tới tôi** (`PENDING`).

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "pairKey": "00000000-0000-4000-8000-000000000002#00000000-0000-4000-8000-000000000006",
      "user": {
        "id": "00000000-0000-4000-8000-000000000006",
        "username": "hagiang",
        "displayName": "Hoàng Hà Giang",
        "bio": "Nghiên cứu phát hiện bất thường và bảo mật web.",
        "avatarUrl": null
      },
      "mutualFriendCount": 2,
      "createdAt": "2026-11-20T07:20:00.000Z"
    }
  ]
}
```

---

### 3. `GET /api/v1/friendships/requests/outgoing`
Danh sách lời mời kết bạn **tôi đã gửi** và đang chờ phản hồi. Cấu trúc Response giống `requests/incoming`.

---

### 4. `POST /api/v1/friendships/requests/:targetUserId`
Gửi lời mời kết bạn tới `targetUserId`. Tự động ghi `:ActivityEvent(FRIEND_REQUEST_SENT)` và tạo `:Notification(FRIEND_REQUEST)` cho người nhận.

**Response `201 Created`:**
```json
{
  "success": true,
  "data": {
    "pairKey": "00000000-0000-4000-8000-000000000002#00000000-0000-4000-8000-000000000006",
    "status": "PENDING"
  },
  "message": "Đã gửi lời mời kết bạn"
}
```
**Lỗi thường gặp:** `400` (tự kết bạn chính mình), `403` (đang chặn nhau), `404` (không thấy user), `409` (đã là bạn bè / đã gửi lời mời / đối phương đã gửi lời mời đến bạn).

---

### 5. `POST /api/v1/friendships/requests/:requesterId/accept`
Chấp nhận lời mời kết bạn từ `requesterId`. Tạo cạnh `[:FRIENDS]`, ghi `:ActivityEvent(FRIEND_ACCEPTED)` và gửi thông báo cho `requesterId`.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "status": "ACCEPTED" },
  "message": "Đã chấp nhận lời mời kết bạn"
}
```

---

### 6. `POST /api/v1/friendships/requests/:requesterId/reject`
Từ chối lời mời kết bạn đến.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "status": "REJECTED" },
  "message": "Đã từ chối lời mời kết bạn"
}
```

---

### 7. `DELETE /api/v1/friendships/requests/:targetUserId`
Hủy lời mời kết bạn mà tôi đã gửi.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "status": "CANCELLED" },
  "message": "Đã hủy lời mời kết bạn"
}
```

---

### 8. `DELETE /api/v1/friendships/:friendId`
Hủy kết bạn (xóa cạnh `[:FRIENDS]`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã hủy kết bạn"
}
```

---

## B. Friend Recommendations (`/api/v1/recommendations`)

### 1. `GET /api/v1/recommendations/friends?limit=10`
Gợi ý kết bạn thông minh kết hợp **3 tầng**:
1. **Đồ thị bậc 2 thời gian thực trên Neo4j (`GRAPH_REALTIME`):** tính Common Neighbors, Jaccard, Adamic–Adar, Resource Allocation + trả về danh sách tên bạn chung cụ thể.
2. **Kết hợp điểm ML (`HYBRID_ML`):** tự động cộng hưởng thêm `mlScore` từ cạnh `[:ML_RECOMMENDED]` do PySpark Logistic Regression ghi vào Neo4j.
3. **Cold-start fallback (`COLD_START`):** khi chưa đủ ứng viên bậc 2 (ví dụ test bằng tài khoản `newbie_an`), tự đề xuất theo sở thích chung (`sharedInterests`) và độ tích cực cộng đồng.

Tự động loại trừ: chính mình, ADMIN, đã là bạn bè, đang có lời mời `PENDING`, đang `BLOCKED` hoặc đã bấm `dismiss`.

**Query Params:** `limit` (1–30, default `10`).

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "00000000-0000-4000-8000-000000000006",
      "username": "hagiang",
      "displayName": "Hoàng Hà Giang",
      "bio": "Nghiên cứu phát hiện bất thường và bảo mật web.",
      "avatarUrl": null,
      "interests": ["security", "ml", "anomaly"],
      "mutualFriendCount": 2,
      "mutualFriendNames": ["Trần Thanh Bình", "Phạm Quang Dũng"],
      "sharedInterests": [],
      "adamicAdar": 1.4427,
      "resourceAllocation": 0.5833,
      "jaccard": 0.5,
      "mlScore": 0.4318,
      "finalScore": 0.467,
      "source": "HYBRID_ML",
      "reason": "Có 2 bạn chung: Trần Thanh Bình, Phạm Quang Dũng • Điểm mô hình ML 43%"
    }
  ],
  "meta": {
    "total": 5,
    "graphBasedCount": 3,
    "coldStartCount": 1,
    "mlEnhancedCount": 2
  }
}
```

---

### 2. `POST /api/v1/recommendations/friends/:targetUserId/dismiss`
Ẩn một người dùng khỏi danh sách gợi ý kết bạn (tạo cạnh `[:DISMISSED_SUGGESTION]`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã ẩn người dùng này khỏi danh sách gợi ý kết bạn"
}
```

---

### 3. `DELETE /api/v1/recommendations/friends/:targetUserId/dismiss`
Khôi phục lại người dùng đã ẩn gợi ý.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã khôi phục người dùng vào danh sách gợi ý"
}
```
