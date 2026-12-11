# Giới thiệu Tổng quan về T-SocialMK



## 1. T-SocialMK là gì?

**T-SocialMK** là một ứng dụng mạng xã hội gọn nhẹ, giao diện tiếng Việt, nơi mọi người có thể kết nối bạn bè, chia sẻ bài viết và tương tác hàng ngày.

Điểm khác biệt của T-SocialMK so với một mạng xã hội cơ bản nằm ở **hai khả năng thông minh tích hợp sẵn**:
1. **Gợi ý đúng người bạn có thể quen biết** — kể cả khi bạn là thành viên mới tinh chưa có người bạn nào.
2. **Sớm phát hiện tài khoản có dấu hiệu bất thường hoặc spam** — giúp đội ngũ quản trị bảo vệ cộng đồng an toàn, văn minh mà không làm phiền người dùng bình thường.

---

## 2. Hai vấn đề thực tế mà ứng dụng giải quyết

Khi sử dụng mạng xã hội hằng ngày, ai cũng thường gặp hai tình huống khó chịu:

| Vấn đề thường gặp | Cách T-SocialMK giải quyết |
| :--- | :--- |
| **Khó tìm người quen:** Người mới vào thường thấy bảng tin trống rỗng, hoặc bị gợi ý toàn những người hoàn toàn xa lạ, nổi tiếng nhưng không liên quan đến mình. | Hệ thống nhìn vào **vòng kết nối bạn bè thân thiết** và **sở thích chung** để đưa ra danh sách gợi ý sát thực tế hơn, thay vì chỉ đếm đơn thuần xem hai người có bao nhiêu bạn chung. |
| **Tài khoản ảo, spam & dò mật khẩu:** Kẻ xấu thường gửi lời mời kết bạn ồ ạt, đăng tin rác liên tục hoặc thử đăng nhập sai mật khẩu nhiều lần để chiếm tài khoản. | Hệ thống liên tục theo dõi nhịp độ hoạt động để phát hiện sớm hành vi khác thường, **giải thích rõ lý do bằng tiếng Việt** và chuyển cho quản trị viên xử lý kịp thời. |

---

## 3. Người dùng có thể làm gì trên T-SocialMK?

Khi đăng nhập với tư cách thành viên, bạn có đầy đủ các trải nghiệm quen thuộc của một mạng xã hội:

- **Bảng tin & chia sẻ bài viết:** Đăng trạng thái kèm thẻ chủ đề (`#hashtag`), chọn hiển thị *Công khai* hoặc *Chỉ bạn bè*, thích và bình luận trên bài viết của mọi người.
- **Kết nối bạn bè:** Tìm kiếm thành viên theo tên (hỗ trợ tìm tiếng Việt dễ dàng), gửi, chấp nhận hoặc từ chối lời mời kết bạn, xem số bạn chung với từng người.
- **Gợi ý kết bạn thông minh:**
  - *Với thành viên đã có bạn bè:* Ưu tiên giới thiệu những người có mối liên hệ gần gũi trong cùng nhóm bạn nhỏ và trùng sở thích — tránh gợi ý nhầm những tài khoản quá đại trà.
  - *Với thành viên mới chưa có bạn nào:* Tự động gợi ý dựa trên sở thích bạn đã chọn và những thành viên tích cực trong cộng đồng để bạn nhanh chóng hòa nhập.
- **Trang cá nhân & thông báo:** Cập nhật giới thiệu bản thân, danh sách sở thích, nhận thông báo ngay khi có lời mời kết bạn, lượt thích hay bình luận mới.
- **Báo cáo vi phạm:** Khi gặp bài viết không phù hợp hoặc tài khoản có dấu hiệu xấu, người dùng có thể gửi báo cáo trực tiếp cho quản trị viên xem xét.

---

## 4. Cách hệ thống bảo vệ cộng đồng (Dành cho Quản trị viên)

T-SocialMK có khu vực quản trị riêng, tập trung vào tính **minh bạch và an toàn**:

- **Phát hiện dấu hiệu bất thường theo thời gian thực:** Tự động chú ý khi một tài khoản đột ngột hoạt động khác hẳn ngày thường — chẳng hạn đăng nhập sai mật khẩu liên tiếp, gửi hàng loạt lời mời kết bạn tới nhiều người lạ trong 1 giờ, đăng bài/bình luận dồn dập hoặc bị nhiều người báo cáo.
- **Giải thích rõ lý do bằng tiếng Việt:** Thay vì chỉ gắn một con số khó hiểu, mỗi cảnh báo đều ghi rõ nguyên nhân (ví dụ: *"Gửi lời mời kết bạn ồ ạt tới 9 tài khoản khác nhau trong 1 giờ"*).
- **Con người giữ quyền quyết định cuối cùng:** Hệ thống **không tự động khóa tài khoản** để tránh khóa nhầm người dùng thật. Quản trị viên luôn là người kiểm tra và chọn hướng xử lý:
  - *Xác nhận vi phạm & đình chỉ 24 giờ* (tự động đăng xuất phiên hiện tại của tài khoản đó),
  - *Xác nhận cảnh báo nhưng giữ hoạt động* để tiếp tục theo dõi, hoặc
  - *Đánh dấu báo động nhầm* nếu đó là hành vi bình thường.
- **Kiểm duyệt & nhật ký minh bạch:** Hỗ trợ xử lý báo cáo bài viết, quản lý thành viên và lưu lại toàn bộ lịch sử thao tác quản trị để dễ đối chiếu sau này.
- **Công cụ mô phỏng để kiểm thử:** Cho phép ban quản trị chủ động thử các tình huống giả lập (như thử dò mật khẩu hay spam kết bạn) để kiểm tra ngay độ nhạy của hệ thống, sau đó dọn sạch chỉ bằng một nút bấm.

---

## 5. Kết quả kiểm chứng trên dữ liệu thực tế

Để bảo đảm hai tính năng thông minh không chỉ dừng ở ý tưởng, đội ngũ đã kiểm thử trên hai bộ dữ liệu mạng xã hội công khai có uy tín trong giới nghiên cứu (tất cả kết quả đều giữ nguyên sự thật, không chỉnh sửa làm đẹp số liệu):

### Gợi ý kết bạn *(kiểm chứng trên 4.039 người dùng & 88.234 mối quan hệ bạn bè)*
Hệ thống tạm giấu đi một phần quan hệ bạn bè có thật để xem khả năng tự đoán lại chính xác đến đâu:
- **Phân biệt người quen và người lạ:** Nếu đặt ngẫu nhiên 1 người quen thật cạnh 1 người lạ, hệ thống chấm điểm đúng cho người quen cao hơn **khoảng 92% số lần** (hơn 9 trên 10 lần).
- **Độ hiệu quả trong danh sách gợi ý ngắn:** Chỉ trong **10 người gợi ý đầu tiên**, hệ thống đã tìm lại được **43,4%** số bạn bè bị giấu — vượt trội rõ rệt so với cách chỉ đếm số bạn chung thông thường ở mọi tiêu chí đánh giá.

### Phát hiện tài khoản spam *(kiểm chứng trên 41.455 tài khoản mạng xã hội thực tế)*
Hệ thống chỉ học cách nhận diện hành vi của người dùng bình thường (không xem trước danh sách tài khoản spam), sau đó đem kiểm tra độc lập trên **6.219 tài khoản**:
- **Tỷ lệ phát hiện spam:** Bắt được **92,1% tài khoản spam** (`3.067` trên `3.330` tài khoản spam). Trong đó, nhóm tài khoản mới tạo nhưng hoạt động dồn dập được phát hiện tới **99,5%**, nhóm theo dõi ồ ạt một chiều đạt **95,6%**.
- **Độ chính xác khi cảnh báo:** Khoảng **77,4%** số tài khoản bị gắn cờ đúng là spam thật.
- **Hạn chế được ghi nhận thẳng thắn:** Khoảng **31%** tài khoản bình thường (`898` trên `2.889`) có thể bị cảnh báo nhầm — nguyên nhân chủ yếu là các tài khoản người nổi tiếng, trang tin tức hoặc nhà sáng tạo nội dung đăng bài và theo dõi với tần suất rất cao, nhìn qua số liệu rất giống tài khoản tự động. Đây chính là lý do T-SocialMK luôn đặt **quản trị viên ở khâu duyệt cuối cùng**.

---

## 6. Trải nghiệm nhanh với 3 nhân vật mẫu

Trên bản dùng thử của ứng dụng, bạn có thể nhấn chọn nhanh 1 trong 3 tài khoản mẫu có sẵn ngay tại màn hình đăng nhập để xem đầy đủ các góc nhìn:

| Tài khoản mẫu | Vai trò | Nên thử gì với tài khoản này? |
| :--- | :--- | :--- |
| **Nguyễn Minh An** (`minhan`) | Thành viên đã có nhóm bạn | Xem bảng tin, đăng bài, vào mục **Bạn bè → Gợi ý kết bạn** để xem gợi ý theo vòng bạn chung và sở thích. |
| **Nguyễn Thành Tân** (`newbie_an`) | Thành viên mới (chưa có bạn) | Xem cách ứng dụng vẫn đưa ra danh sách gợi ý phù hợp cho người mới hoàn toàn mà không bị trang trắng. |
| **Quản trị viên** (`admin@tsocialmk.local`) | Ban quản trị hệ thống | Xem trang **Tổng quan**, mở **Giám sát bất thường** để thử mô phỏng tình huống spam và duyệt xử lý, hoặc xem biểu đồ trực quan ở mục **Nghiên cứu**. |

---

## 7. Định hướng phát triển trong tương lai

T-SocialMK hiện là phiên bản thử nghiệm hoàn chỉnh (MVP). Trong các giai đoạn tiếp theo, ứng dụng hướng tới:
- **Cập nhật tức thì hơn:** Tự động làm mới gợi ý kết bạn và rà soát rủi ro liên tục ngay khi có hoạt động mới, thay vì cập nhật theo từng đợt định kỳ.
- **Giảm tối đa cảnh báo nhầm:** Học từ các lần quản trị viên đánh dấu *"báo động nhầm"* để hệ thống ngày càng phân biệt tốt hơn giữa người dùng tích cực (như trang tin, người nổi tiếng) và tài khoản spam thật.
- **Mở rộng trải nghiệm người dùng:** Bổ sung nhắn tin trực tiếp, chia sẻ hình ảnh phong phú hơn và nâng cấp hạ tầng để phục vụ mượt mà nhiều người dùng cùng lúc.
