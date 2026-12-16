# MoodGo Context Tags Dictionary (`context_tags`)

Tài liệu chuẩn hóa bộ từ điển ngữ cảnh (`context_tags`) dùng cho công cụ gợi ý địa điểm theo thời tiết, tâm trạng, khung giờ và đặc tính không gian (SRS MoodGo v1.0 — D02).

- **Nguồn đồng bộ SQL:** `backend/src/main/resources/db/migration/V2__seed_context_tags.sql`
- **Liên kết bảng:** `place_tags (place_id, tag_id, weight)` với `weight` thuộc `[0.00, 1.00]` thể hiện mức độ phù hợp của địa điểm với từng tag.
- **Quy ước mã (`code`):** `snake_case`, chữ thường, bất biến (immutable) sau khi phát hành để tránh lệch dữ liệu lọc & lịch sử check-in.

---

## 1. Nhóm `WEATHER` (Thời tiết — 6 tags)

| `code` | `group_type` | `label_vi` | Ngữ cảnh áp dụng |
| :--- | :--- | :--- | :--- |
| `cold` | `WEATHER` | Trời lạnh | Nhiệt độ thấp, ưu tiên đồ nóng, không gian ấm cúng, kín gió |
| `rainy` | `WEATHER` | Trời mưa | Có mưa, ưu tiên trong nhà, dễ đỗ xe, ngồi lâu không bị ướt |
| `hot` | `WEATHER` | Trời nóng | Nhiệt độ cao, ưu tiên điều hòa mát, đồ uống giải nhiệt |
| `cool` | `WEATHER` | Trời mát | Thời tiết dễ chịu, phù hợp cả ngoài trời lẫn không gian mở |
| `humid` | `WEATHER` | Trời nồm ẩm | Độ ẩm cao, ưu tiên nơi thoáng khí, có điều hòa hút ẩm |
| `sunny` | `WEATHER` | Trời nắng đẹp | Nắng đẹp, lý tưởng cho cảnh quan ngoài trời, chụp ảnh, rooftop |

---

## 2. Nhóm `MOOD` (Tâm trạng & Nhu cầu — 7 tags)

| `code` | `group_type` | `label_vi` | Ngữ cảnh áp dụng |
| :--- | :--- | :--- | :--- |
| `chill` | `MOOD` | Thư giãn / Chill | Nhẹ nhàng, không vội vã, nghe nhạc, trò chuyện thoải mái |
| `energize` | `MOOD` | Nạp năng lượng | Không khí sôi động, đồ ăn/uống giúp tỉnh táo, lên tinh thần |
| `dating` | `MOOD` | Hẹn hò | Lãng mạn, riêng tư vừa đủ, ánh sáng và thẩm mỹ tốt |
| `hangout` | `MOOD` | Tụ tập bạn bè | Rộng rãi, thoải mái nói chuyện, dễ gọi món chia nhóm |
| `deadline` | `MOOD` | Chạy deadline / Học tập | Yên tĩnh, bàn ghế ngồi lâu thoải mái, Wi-Fi mạnh và ổ cắm |
| `healing` | `MOOD` | Chữa lành | Gần thiên nhiên, view thoáng (hồ/cây xanh), tách biệt ồn ào |
| `comfort` | `MOOD` | Tìm cảm giác ấm áp | Đồ ăn quen thuộc, không gian thân thiện, dễ chịu khi mệt mỏi |

---

## 3. Nhóm `TIME` (Khung giờ — 5 tags)

| `code` | `group_type` | `label_vi` | Khung giờ tham chiếu |
| :--- | :--- | :--- | :--- |
| `morning` | `TIME` | Buổi sáng | 06:00 – 10:30 (ăn sáng, cà phê sáng, dạo sớm) |
| `lunch` | `TIME` | Buổi trưa | 11:00 – 14:00 (cơm trưa, nghỉ trưa, quán mát) |
| `afternoon` | `TIME` | Buổi chiều | 14:00 – 17:30 (trà chiều, làm việc, ngắm hoàng hôn) |
| `evening` | `TIME` | Buổi tối | 17:30 – 22:00 (ăn tối, hẹn hò, dạo phố, rooftop) |
| `late_night` | `TIME` | Đêm muộn | 22:00 – 03:00 (ăn đêm, cà phê 24h, trò chuyện khuya) |

---

## 4. Nhóm `FEATURE` (Đặc tính không gian & Tiện ích — 9 tags)

| `code` | `group_type` | `label_vi` | Ý nghĩa lọc |
| :--- | :--- | :--- | :--- |
| `indoor` | `FEATURE` | Trong nhà / Có điều hòa | Có không gian kín, tránh mưa nắng tốt |
| `outdoor` | `FEATURE` | Ngoài trời | Sân vườn, vỉa hè thoáng, không gian mở |
| `rooftop` | `FEATURE` | Sân thượng / Rooftop | Tầng cao, ngắm thành phố, thích hợp chiều tối |
| `lake_view` | `FEATURE` | View hồ | Nhìn ra mặt nước/hồ, thoáng đãng |
| `wifi_plug` | `FEATURE` | Wi-Fi mạnh & Ổ cắm | Đáp ứng làm việc, học tập bằng laptop |
| `quiet` | `FEATURE` | Yên tĩnh | Độ ồn thấp, dễ tập trung hoặc trò chuyện riêng tư |
| `group_friendly` | `FEATURE` | Phù hợp đi nhóm đông | Có bàn dài/ghép bàn, chứa được nhóm 5+ người |
| `budget_friendly` | `FEATURE` | Giá bình dân | Chi phí hợp lý cho sinh viên / đi thường xuyên |
| `parking_easy` | `FEATURE` | Dễ đỗ xe | Có bãi đỗ xe máy/ô tô thuận tiện, an toàn |

---

## 5. Tổng hợp số lượng

| Nhóm (`group_type`) | Số lượng tag |
| :--- | :---: |
| `WEATHER` | 6 |
| `MOOD` | 7 |
| `TIME` | 5 |
| `FEATURE` | 9 |
| **Tổng cộng** | **27** |
