# MoodGo — Luồng Màn Hình & Wireframe Cốt Lõi (D01 — F01)

Tài liệu đặc tả luồng điều hướng (User Flow) và bố cục wireframe cho 5 trụ cột của MoodGo, đồng bộ với `DESIGN.md` và `docs/context-tags.md`.

## 1. Luồng điều hướng tổng thể (User Flow)

```mermaid
flowchart LR
    A["Trang chủ Khám phá (/)"] -->|"Chốt nhanh 30s"| B["Modal Chốt nhanh"]
    A -->|"Chọn địa điểm"| C["Chi tiết Địa điểm (/places/:id)"]
    C -->|"Chỉ đường"| GM["Google Maps Deep Link"]
    A -->|"Lên kèo trọn ngày (v2.0)"| D["Day Planner (/day-planner)"]
    A -->|"Chốt kèo nhóm (v2.0)"| E["Vote Room (/vote-rooms/:code)"]
    A -->|"Nhật ký cá nhân (v2.0)"| F["My Places (/my-places)"]
    A -->|"Đăng nhập / Đăng ký"| G["Auth (/login, /register)"]
```

## 2. Wireframe Trang chủ Khám phá (`/`)

### Mobile-First (`375px – 767px`)
```text
+--------------------------------------+
| [Logo MoodGo]      [Mát|Mưa|Nắng] [U]|  <- Header (64px)
+--------------------------------------+
| ☀ 22°C Mát mẻ · Chiều · Cầu Giấy     |  <- WeatherBanner
| "Trời mát hợp cà phê view hồ..."     |
+--------------------------------------+
| [Thư giãn*] [Nạp NL] [Hẹn hò] [Tụ..] |  <- MoodPicker (1-tap horizontal)
+--------------------------------------+
| Ngân sách/người: 150.000đ            |  <- BudgetSlider
| [====●----------] [50k][150k*][300k] |
+--------------------------------------+
| [ ⚡ Chốt nhanh 30 giây ]  [Bản đồ]  |  <- QuickPick CTA + Map Toggle
+--------------------------------------+
| +----------------------------------+ |
| | [Ảnh 16:10] [Cà phê]    [1.2 km] | |  <- PlaceCard
| | ✨ Hợp trời mát & Thư giãn       | |
| | Tên quán · Giờ mở · ~85k/người   | |
| | [Chỉ đường Maps]     [Chi tiết]  | |
| +----------------------------------+ |
+--------------------------------------+
| [Khám phá] [Lịch trình] [Kèo] [Tôi]  |  <- Bottom Nav (64px)
+--------------------------------------+
```

### Desktop Split-View (`>= 1024px`, `max-w-1280px`)
```text
+-------------------------------------------------------------------+
| [MoodGo]  Khám phá | Lịch trình | Chốt kèo | Nhật ký   [Theme][U] |
+----------------------------------+--------------------------------+
| WeatherBanner                    |                                |
| MoodPicker (7 chips wrap)        |                                |
| BudgetSlider + QuickPick 30s     |   Interactive Leaflet / OSM    |
| Category Filter (All/Ăn/Uống/CĐ) |   - Blue GPS User Dot          |
| -------------------------------- |   - Radius Circle (3km)        |
| [PlaceCard 1]                    |   - Color-coded Place Markers  |
| [PlaceCard 2]                    |   - Active Marker Popup        |
| [PlaceCard 3] ... (scrollable)   |         (sticky 100vh)         |
+----------------------------------+--------------------------------+
```

## 3. Wireframe Chi tiết Địa điểm (`/places/:id`)
- **Top:** Cover photo 16:9, Category pill, Rating, Giờ mở cửa, Địa chỉ, nút `Chỉ đường Google Maps`.
- **Context Tags:** Nhãn thời tiết/tâm trạng/tiện ích khớp từ `context_tags`.
- **PriceBreakdownCard (Giá 2 tầng):** Vé vào cổng | Phí gửi xe | Ăn/uống TB | Phụ thu cuối tuần | **Tổng ước tính/người** + nhãn `"Cập nhật X ngày trước"` + nút `"Giá vẫn đúng"` / `"Cập nhật giá"`.
- **Mini Map & Reviews:** Bản đồ vị trí nhỏ + bộ lọc đánh giá `"Đã trải nghiệm thật"`.

## 4. Wireframe Auth (`/login`, `/register`)
- `AuthCard` căn giữa (`max-w-[420px]`), tab chuyển đổi Đăng nhập / Đăng ký, trường nhập liệu có label rõ ràng, ẩn/hiện mật khẩu, báo lỗi inline (mật khẩu 8–72 ký tự).
