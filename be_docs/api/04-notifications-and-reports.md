# 04. Notifications & Reports API

*Tất cả endpoint trong tài liệu này yêu cầu đăng nhập.*

---

## A. Notifications (`/api/v1/notifications`)

### 1. `GET /api/v1/notifications?limit=30&unreadOnly=false`
Lấy danh sách thông báo hoạt động của người dùng hiện tại cùng tổng số chưa đọc (`unreadCount`).

**Query Params:**
- `limit` (1–100, default `30`)
- `unreadOnly`: `"true"` hoặc `"false"` (default `"false"`)

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "unreadCount": 2,
    "items": [
      {
        "id": "9f8e7d6c-...",
        "type": "POST_COMMENTED",
        "actorId": "00000000-0000-4000-8000-000000000003",
        "targetId": "10000000-0000-4000-8000-000000000001",
        "message": "Trần Thanh Bình đã bình luận về bài viết của bạn",
        "isRead": false,
        "createdAt": "2026-11-20T07:22:00.000Z"
      },
      {
        "id": "4e3d2c1b-...",
        "type": "FRIEND_REQUEST",
        "actorId": "00000000-0000-4000-8000-000000000006",
        "targetId": "00000000-0000-4000-8000-000000000006",
        "message": "Hoàng Hà Giang đã gửi cho bạn lời mời kết bạn",
        "isRead": false,
        "createdAt": "2026-11-20T07:20:00.000Z"
      }
    ]
  }
}
```
> Các loại `type`: `"FRIEND_REQUEST" | "FRIEND_ACCEPTED" | "POST_LIKED" | "POST_COMMENTED" | "COMMENT_LIKED"`.

---

### 2. `PATCH /api/v1/notifications/:notificationId/read`
Đánh dấu 1 thông báo là đã đọc.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã đánh dấu đã đọc"
}
```

---

### 3. `PATCH /api/v1/notifications/read-all`
Đánh dấu tất cả thông báo chưa đọc thành đã đọc.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": { "updatedCount": 2 },
  "message": "Đã đánh dấu tất cả thông báo là đã đọc"
}
```

---

## B. Reports (`/api/v1/reports`)

Cho phép người dùng báo cáo bài viết hoặc tài khoản vi phạm. Báo cáo sẽ đổ về hàng đợi kiểm duyệt của Admin và tham gia làm tín hiệu cộng đồng trong bộ quét bất thường.

### 1. `POST /api/v1/reports`
Gửi báo cáo vi phạm mới.

**Request Body:**
```json
{
  "targetType": "POST",
  "targetId": "10000000-0000-4000-8000-000000000001",
  "reason": "SPAM",
  "description": "Bài viết đăng lặp nội dung quảng cáo nhiều lần"
}
```
> - `targetType`: `"USER"` hoặc `"POST"`
> - `reason`: `"SPAM" | "HARASSMENT" | "FAKE_ACCOUNT" | "INAPPROPRIATE" | "OTHER"`
> - `description`: chuỗi tối đa 500 ký tự (optional)

**Response `201 Created`:**
```json
{
  "success": true,
  "data": {
    "id": "7a6b5c4d-...",
    "targetType": "POST",
    "targetId": "10000000-0000-4000-8000-000000000001",
    "reason": "SPAM",
    "description": "Bài viết đăng lặp nội dung quảng cáo nhiều lần",
    "status": "PENDING",
    "createdAt": "2026-11-20T07:25:00.000Z"
  },
  "message": "Đã gửi báo cáo tới quản trị viên"
}
```
**Lỗi thường gặp:** `400` (tự báo cáo mình), `404` (không thấy đối tượng), `409` (đã gửi báo cáo đang chờ xử lý cho đối tượng này).

---

### 2. `GET /api/v1/reports/mine`
Xem danh sách các báo cáo vi phạm do chính mình đã gửi.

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
      "description": "Bài viết đăng lặp nội dung quảng cáo nhiều lần",
      "status": "PENDING",
      "createdAt": "2026-11-20T07:25:00.000Z"
    }
  ]
}
```
