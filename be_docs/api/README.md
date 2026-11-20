# Tài liệu API Backend — Weylume Social Network

Tài liệu mô tả đầy đủ các endpoint, tham số, Request Body và Response JSON thực tế của `src/api` (Express 5 + TypeScript + Neo4j + PySpark Analytics) phục vụ kiểm thử với **Postman**, **Thunder Client**, **Insomnia** hoặc `curl`.

> Xem hướng dẫn cài đặt, khởi chạy Neo4j, seed dữ liệu và danh sách script tại [README.md gốc dự án](../../README.md).

---

## 1. Quy ước chung của API

- **Base URL:** `http://localhost:3000`
- **API Prefix:** `/api/v1`
- **Content-Type:** `application/json`
- **Xác thực (Authentication):** Hỗ trợ đồng thời **2 cách**:
  1. Header: `Authorization: Bearer <accessToken>` *(khuyên dùng khi test Postman)*
  2. HttpOnly Cookie: `accessToken` & `refreshToken` (tự động set khi gọi `/auth/register`, `/auth/login`, `/auth/refresh`)

### Định dạng Response thành công
```json
{
  "success": true,
  "data": {},
  "message": "Thông báo tùy chọn"
}
```

### Định dạng Response lỗi chung
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | TOO_MANY_REQUESTS | ROUTE_NOT_FOUND | INTERNAL_SERVER_ERROR",
    "message": "Mô tả lỗi bằng tiếng Việt",
    "details": {}
  }
}
```

---

## 2. Dữ liệu định danh mẫu (sau khi `npm run seed`)

| Đối tượng | Giá trị / UUID | Ghi chú |
| :--- | :--- | :--- |
| **Admin** (`admin@weylume.local`) | `00000000-0000-4000-8000-000000000001` | Mật khẩu: `Admin@123456` |
| **User** (`minhan`) | `00000000-0000-4000-8000-000000000002` | Mật khẩu: `User@123456` (3 bạn bè) |
| **User** (`thanhbinh`) | `00000000-0000-4000-8000-000000000003` | Mật khẩu: `User@123456` |
| **User** (`hagiang`) | `00000000-0000-4000-8000-000000000006` | Ứng viên gợi ý bậc 2 của `minhan` |
| **User** (`ducanh`) | `00000000-0000-4000-8000-000000000007` | Ứng viên gợi ý bậc 2 / test Simulator |
| **User Cold-Start** (`newbie_an`) | `00000000-0000-4000-8000-000000000018` | 0 bạn bè (test Cold-Start gợi ý) |
| **Post PUBLIC** (`minhan`) | `10000000-0000-4000-8000-000000000001` | Bài viết công khai |
| **Post FRIENDS_ONLY** (`hoangnam`) | `10000000-0000-4000-8000-000000000006` | Bài viết chỉ dành cho bạn bè |

---

## 3. Danh mục tài liệu từng nhóm API

1. [01-auth-and-users.md](./01-auth-and-users.md) — Health Check, Auth (Đăng ký, Đăng nhập, Refresh, Sessions, Đổi mật khẩu) & Users (Hồ sơ, Tìm kiếm tiếng Việt không dấu, Chặn, Nhật ký bảo mật)
2. [02-friendships-and-recommendations.md](./02-friendships-and-recommendations.md) — Kết bạn (`:FriendPair` + `[:FRIENDS]`) & Gợi ý kết bạn (Đồ thị bậc 2 + ML Logistic Regression + Cold-start + Dismiss)
3. [03-posts-comments-likes.md](./03-posts-comments-likes.md) — Bài viết, Newsfeed, Bình luận & Lượt thích
4. [04-notifications-and-reports.md](./04-notifications-and-reports.md) — Thông báo hoạt động & Báo cáo vi phạm
5. [05-admin-and-anomaly.md](./05-admin-and-anomaly.md) — Quản trị Hệ thống, Quét bất thường Real-time, Thẩm định cảnh báo, Demo Simulator & Audit Log (`ADMIN`)
6. [06-research-bigdata.md](./06-research-bigdata.md) — Kết quả PySpark Medallion ETL, Logistic Regression, Isolation Forest & Trạng thái đồng bộ Neo4j
7. [openapi.yaml](./openapi.yaml) — Đặc tả chuẩn OpenAPI 3.0
