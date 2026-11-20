# 03. Posts, Feed, Comments & Likes API

*Tất cả endpoint trong tài liệu này yêu cầu đăng nhập.*

---

## A. Posts & Feed (`/api/v1/posts`)

### 1. `GET /api/v1/posts/feed?limit=20&offset=0&scope=all&hashtag=neo4j`
Lấy bảng tin bài viết. Tự động lọc theo quyền riêng tư (`PUBLIC` / `FRIENDS_ONLY`) và loại trừ người đã chặn nhau.

**Query Params:**
- `limit` (1–50, default `20`)
- `offset` (>= 0, default `0`)
- `scope`: `"all"` (mặc định: bài của mình + bạn bè + bài `PUBLIC` cộng đồng) hoặc `"friends"` (chỉ bài của mình và bạn bè)
- `hashtag` (optional): lọc theo hashtag, ví dụ `neo4j` hoặc `#bigdata`

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "10000000-0000-4000-8000-000000000001",
      "content": "Vừa dựng xong cơ sở dữ liệu đồ thị Neo4j cho đồ án Big Data! #neo4j #bigdata",
      "mediaUrls": [],
      "visibility": "PUBLIC",
      "status": "ACTIVE",
      "hashtags": ["neo4j", "bigdata"],
      "likeCount": 1,
      "commentCount": 2,
      "isLikedByMe": false,
      "createdAt": "2026-11-20T00:28:00.000Z",
      "updatedAt": "2026-11-20T00:28:00.000Z",
      "author": {
        "id": "00000000-0000-4000-8000-000000000002",
        "username": "minhan",
        "displayName": "Nguyễn Minh An",
        "avatarUrl": null
      }
    }
  ]
}
```

---

### 2. `GET /api/v1/posts/user/:userId?limit=20&offset=0`
Lấy danh sách bài viết của một người dùng cụ thể (bài `FRIENDS_ONLY` chỉ hiện nếu là chính mình hoặc đã là bạn bè).

**Response `200 OK`:** Mảng `PostItem` giống `GET /feed`.

---

### 3. `GET /api/v1/posts/:postId`
Xem chi tiết 1 bài viết theo `postId`. Trả về `404` nếu bài không tồn tại, bị ẩn/xóa hoặc không có quyền xem.

**Response `200 OK`:** `{ "success": true, "data": PostItem }`.

---

### 4. `POST /api/v1/posts`
Đăng bài viết mới. Tự động tách `#hashtag` từ nội dung (gộp cùng mảng `hashtags` nếu có) và ghi `:ActivityEvent(POST_CREATED)`.

**Request Body:**
```json
{
  "content": "Test đăng bài mới trên Weylume với #Neo4j và #PySpark!",
  "visibility": "PUBLIC",
  "mediaUrls": [],
  "hashtags": ["bigdata"]
}
```
> `visibility`: `"PUBLIC"` (mặc định) hoặc `"FRIENDS_ONLY"`. `content`: 1–3000 ký tự.

**Response `201 Created`:** `{ "success": true, "data": PostItem }`.

---

### 5. `PATCH /api/v1/posts/:postId`
Chỉnh sửa bài viết của chính mình (ít nhất 1 trường).

**Request Body:**
```json
{
  "content": "Nội dung đã chỉnh sửa #neo4j",
  "visibility": "FRIENDS_ONLY"
}
```

**Response `200 OK`:** `{ "success": true, "data": PostItem }`.
**Lỗi thường gặp:** `403 FORBIDDEN` (không phải tác giả), `404 NOT_FOUND`.

---

### 6. `DELETE /api/v1/posts/:postId`
Xóa mềm bài viết (`status = "DELETED"`). Tác giả hoặc `ADMIN` có quyền xóa.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã xóa bài viết"
}
```

---

## B. Comments (`/api/v1/comments`)

### 1. `GET /api/v1/comments/post/:postId?limit=30&offset=0`
Lấy danh sách bình luận của bài viết theo thứ tự thời gian tăng dần.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "3a1b2c3d-...",
      "postId": "10000000-0000-4000-8000-000000000001",
      "content": "Đồ thị Neo4j truy vấn mượt quá!",
      "likeCount": 0,
      "isLikedByMe": false,
      "createdAt": "2026-11-20T07:22:00.000Z",
      "updatedAt": "2026-11-20T07:22:00.000Z",
      "author": {
        "id": "00000000-0000-4000-8000-000000000003",
        "username": "thanhbinh",
        "displayName": "Trần Thanh Bình",
        "avatarUrl": null
      }
    }
  ]
}
```

---

### 2. `POST /api/v1/comments/post/:postId`
Thêm bình luận mới vào bài viết. Tự động tăng `commentCount`, ghi `:ActivityEvent(COMMENT_CREATED)` và gửi `:Notification(POST_COMMENTED)` cho chủ bài viết (nếu không phải tự bình luận).

**Request Body:**
```json
{
  "content": "Bài viết rất chi tiết và dễ hiểu!"
}
```

**Response `201 Created`:** `{ "success": true, "data": CommentItem }`.

---

### 3. `PATCH /api/v1/comments/:commentId`
Chỉnh sửa bình luận của chính mình.

**Request Body:**
```json
{
  "content": "Nội dung bình luận đã chỉnh sửa"
}
```

**Response `200 OK`:** `{ "success": true, "data": CommentItem }`.

---

### 4. `DELETE /api/v1/comments/:commentId`
Xóa mềm bình luận (người viết bình luận, chủ bài viết hoặc `ADMIN` có quyền xóa).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Đã xóa bình luận"
}
```

---

## C. Likes (`/api/v1/likes`)

Tất cả thao tác Like/Unlike đều **idempotent** (gọi nhiều lần không gây trùng lặp).

### 1. `POST /api/v1/likes/posts/:postId`
Thích bài viết. Ghi `:ActivityEvent(POST_LIKED)` và tạo thông báo cho chủ bài viết (khi thích lần đầu).

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "liked": true,
    "likeCount": 1
  }
}
```

---

### 2. `DELETE /api/v1/likes/posts/:postId`
Bỏ thích bài viết.

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "liked": false,
    "likeCount": 0
  }
}
```

---

### 3. `POST /api/v1/likes/comments/:commentId`
Thích một bình luận. Response: `{ "success": true, "data": { "liked": true, "likeCount": 1 } }`.

### 4. `DELETE /api/v1/likes/comments/:commentId`
Bỏ thích một bình luận. Response: `{ "success": true, "data": { "liked": false, "likeCount": 0 } }`.
