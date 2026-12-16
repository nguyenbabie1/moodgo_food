# MoodGo — Design System & Visual Architecture (`DESIGN.md`)

> **Single Source of Truth** cho Google Stitch (`upload_design_md`) và Frontend TailwindCSS (React/Vite).
> Phiên bản: `1.0.0` · Chuẩn tiếp cận: **WCAG 2.1 AA** · Hỗ trợ: **Mobile-first + Desktop Split-View**.

---

## 1. Brand Identity & Design Philosophy

**MoodGo** là trợ lý phong cách sống nhận biết bối cảnh (*Context-Aware Lifestyle Assistant*) giúp sinh viên, dân văn phòng và các cặp đôi tại Việt Nam (khởi điểm Hà Nội) trả lời câu hỏi *"Hôm nay ăn gì, uống gì, đi đâu?"* theo **Thời tiết × Tâm trạng × Ngân sách**.

### 4 Nguyên tắc cốt lõi
1. **30-Second Decision (Chạm-là-chốt):** Giảm tải lựa chọn bằng chip 1 chạm, mặc định thông minh theo GPS + thời tiết thực tế và nút "Chốt nhanh 30 giây".
2. **Weather-Empathy (Cảm xúc hóa theo thời tiết):** Giao diện tự động chuyển bảng màu ấm/mát/tươi theo điều kiện thời tiết hiện tại (SRS F03) nhưng vẫn giữ nguyên cấu trúc nhận diện thương hiệu.
3. **Radical Price Transparency (Minh bạch chi phí):** Mọi địa điểm hiển thị rõ giá 2 tầng (ước tính/người + bảng bóc tách vé, gửi xe, ăn uống, phụ thu cuối tuần) bằng font số đơn cách (`tabular-nums`).
4. **Mobile-First Thumb Ergonomics & Desktop Clarity:** Một tay dễ thao tác trên di động (`>= 44×44px` touch target); mở rộng thành Split-View trực quan với bản đồ Leaflet trên Desktop.

---

## 2. 3-Tier Design Token System (WCAG 2.1 AA)

Kiến trúc token 3 tầng: `Primitive Tokens` → `Semantic Tokens` (biến đổi theo `data-weather-theme`) → `Component Tokens`.

### 2.1. Primitive Palette & Dynamic Weather-Adaptive Themes (SRS F03)

| Token Semantic | Theme 1: `cool` (Mát mẻ — Mặc định) | Theme 2: `rainy` (Mưa / Lạnh — Tông ấm) | Theme 3: `hot` (Nắng nóng — Tông mát) |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` (Cool White) | `#FFFBEB` (Warm Cream) | `#F0F9FF` (Ice Sky) |
| `--bg-surface` | `#FFFFFF` (Pure White) | `#FFFFFF` (Pure White) | `#FFFFFF` (Pure White) |
| `--bg-subtle` | `#F1F5F9` (Slate 100) | `#FEF3C7` (Amber 100) | `#E0F2FE` (Sky 100) |
| `--brand-primary` | `#059669` (Emerald 600) | `#D97706` (Amber 600) | `#0284C7` (Sky 600) |
| `--brand-primary-strong` *(AA Text/CTA)* | `#047857` (5.48:1 on `#FFF`) | `#B45309` (5.02:1 on `#FFF`) | `#0369A1` (5.92:1 on `#FFF`) |
| `--brand-accent` | `#10B981` (Fresh Mint) | `#EA580C` (Terracotta) | `#0EA5E9` (Ocean Cyan) |
| `--text-primary` | `#0F172A` (17.7:1) | `#1C1917` (17.1:1) | `#0C4A6E` (9.2:1) |
| `--text-secondary` | `#475569` (7.6:1) | `#57534E` (7.4:1) | `#334155` (9.7:1) |
| `--text-muted` | `#64748B` (4.76:1) | `#78716C` (4.80:1) | `#475569` (7.10:1) |
| `--border-subtle` | `#E2E8F0` | `#FDE68A` | `#BAE6FD` |
| `--border-strong` | `#CBD5E1` | `#F59E0B` | `#38BDF8` |

### 2.2. Shared Semantic Status & Surface Tokens

| Semantic Token | Fill / Text (AA >= 4.5:1) | Soft Surface | Border | Mục đích sử dụng |
| :--- | :--- | :--- | :--- | :--- |
| `--status-success` | `#15803D` | `#DCFCE7` | `#86EFAC` | Đang mở cửa, ngân sách phù hợp |
| `--status-verified` | `#047857` | `#D1FAE5` | `#6EE7B7` | Badge "Đã xác minh giá" / cập nhật mới |
| `--status-warning` | `#B45309` | `#FEF3C7` | `#FCD34D` | Phụ thu cuối tuần, giá cập nhật > 30 ngày |
| `--status-danger` | `#DC2626` | `#FEE2E2` | `#FCA5A5` | Nút Veto (loại quán), lỗi form, quá ngân sách |
| `--status-info` | `#0369A1` | `#E0F2FE` | `#7DD3FC` | Trạng thái GPS, mẹo thời tiết |

### 2.3. Component Tokens (Radius, Elevation, Z-Index)

- **Radius:** `pill: 9999px` (chips, badges) · `control: 12px` (`rounded-xl`, inputs/buttons) · `card: 16px` (`rounded-2xl`, PlaceCard/Banner) · `modal: 24px` (`rounded-3xl`, bottom sheet/auth modal).
- **Elevation (Shadow):**
  - `--shadow-sm`: `0 1px 2px 0 rgb(15 23 42 / 0.05)` (chips, inputs)
  - `--shadow-card`: `0 4px 16px -2px rgb(15 23 42 / 0.06), 0 2px 6px -2px rgb(15 23 42 / 0.04)` (PlaceCard)
  - `--shadow-float`: `0 12px 32px -4px rgb(15 23 42 / 0.14)` (QuickPick CTA, map popover, bottom nav)
- **Z-Index Scale:** `base: 0` · `sticky: 20` · `header/bottom-nav: 30` · `map-controls: 35` · `modal/sheet: 50` · `toast: 60`.

### 2.4. CSS Variables Mapping (Frontend TailwindCSS Ready)

```css
:root,
[data-weather-theme="cool"] {
  --bg-canvas: #F8FAFC;
  --bg-surface: #FFFFFF;
  --bg-subtle: #F1F5F9;
  --brand-primary: #059669;
  --brand-primary-strong: #047857;
  --brand-accent: #10B981;
  --text-primary: #0F172A;
  --text-secondary: #475569;
  --text-muted: #64748B;
  --border-subtle: #E2E8F0;
  --border-strong: #CBD5E1;
}

[data-weather-theme="rainy"] {
  --bg-canvas: #FFFBEB;
  --bg-surface: #FFFFFF;
  --bg-subtle: #FEF3C7;
  --brand-primary: #D97706;
  --brand-primary-strong: #B45309;
  --brand-accent: #EA580C;
  --text-primary: #1C1917;
  --text-secondary: #57534E;
  --text-muted: #78716C;
  --border-subtle: #FDE68A;
  --border-strong: #F59E0B;
}

[data-weather-theme="hot"] {
  --bg-canvas: #F0F9FF;
  --bg-surface: #FFFFFF;
  --bg-subtle: #E0F2FE;
  --brand-primary: #0284C7;
  --brand-primary-strong: #0369A1;
  --brand-accent: #0EA5E9;
  --text-primary: #0C4A6E;
  --text-secondary: #334155;
  --text-muted: #475569;
  --border-subtle: #BAE6FD;
  --border-strong: #38BDF8;
}
```

---

## 3. Typography System (Vietnamese-First)

Ưu tiên dấu tiếng Việt sắc nét, không dính dấu ở cỡ nhỏ và cân bằng giữa tính thân thiện và sự rõ ràng về số liệu.

| Role | Font Family | Mobile Size / Line-Height | Desktop Size / Line-Height | Weight & Tracking |
| :--- | :--- | :--- | :--- | :--- |
| **H1 (Hero / Greeting)** | `Plus Jakarta Sans` | `24px / 32px` | `32px / 40px` | `700` · `-0.02em` |
| **H2 (Section Title)** | `Plus Jakarta Sans` | `20px / 28px` | `24px / 32px` | `700` · `-0.015em` |
| **H3 (Card Title)** | `Plus Jakarta Sans` | `17px / 24px` | `18px / 26px` | `600` · `-0.01em` |
| **H4 (Subheading)** | `Plus Jakarta Sans` | `15px / 22px` | `16px / 24px` | `600` · `0` |
| **Body Primary** | `Be Vietnam Pro`, `Inter` | `14px / 22px` | `15px / 24px` | `400` · `0` |
| **UI Label / Chip** | `Be Vietnam Pro`, `Inter` | `13px / 18px` | `14px / 20px` | `500` · `0` |
| **Caption / Meta** | `Be Vietnam Pro`, `Inter` | `12px / 16px` | `12px / 18px` | `500` · `0.01em` |
| **Price / GPS / Room Code** | `JetBrains Mono` | `14px / 20px` | `15px / 22px` | `600` · `tabular-nums` |

---

## 4. Layout, Spacing & Responsive Grid

Sử dụng hệ lưới cơ sở **4px / 8px** (`4, 8, 12, 16, 20, 24, 32, 48, 64`).

| Breakpoint | Width | Layout Pattern | Navigation & Primary Action |
| :--- | :--- | :--- | :--- |
| **Mobile (Base)** | `375px – 639px` | Single-column feed (`px-4`, `gap-4`), Map dạng toggle tab / bottom sheet | Bottom Navigation Bar (`64px`) + Sticky QuickPick FAB/CTA |
| **Small (`sm`)** | `>= 640px` | Single-column rộng hơn (`px-6`), 2-column grid cho Mood chips | Bottom Navigation Bar |
| **Tablet (`md`)** | `>= 768px` | 2-column PlaceCard grid (`gap-5`), Filter bar ngang | Top Header gọn + Bottom/Side toggle Map |
| **Desktop (`lg`)** | `>= 1024px` | **Split-View**: Cột trái `460px–520px` (Filters + Scrollable Cards), Cột phải `1fr` (Leaflet Map sticky `100vh - 64px`) | Top Header (`64px`, `max-w-[1280px]`): Logo, GPS, Theme indicator, Auth |
| **Wide (`xl`)** | `>= 1280px` | Container `max-w-[1280px]` căn giữa, cột trái `540px` + Map `1fr` | Full Top Header + Inline QuickPick CTA |

- **Accessibility & Ergonomics:** Mọi nút bấm, chip, slider thumb và icon button bắt buộc có vùng chạm tối thiểu `44×44px` trên di động; không bao giờ tràn ngang ở viewport `320px–375px`.

---

## 5. Core Component Specifications

Mọi component bắt buộc hỗ trợ đầy đủ **8 trạng thái**: `Default`, `Hover`, `Focus-visible` (`2px solid var(--brand-primary)` + `2px` offset), `Active/Pressed` (`scale(0.98)`), `Loading/Skeleton` (shimmer mượt), `Empty`, `Disabled` (`opacity: 0.5`, `cursor-not-allowed`), và `Error` (`--status-danger` + icon + text rõ ràng, không chỉ dùng màu).

### 5.1. `WeatherBanner`
- **Anatomy:** Card `rounded-2xl`, nền `--bg-subtle`, viền `1px solid var(--border-subtle)`, padding `16px`. Gồm: Icon thời tiết (mưa/nắng/mát) + Nhiệt độ (`JetBrains Mono`, `24px bold`) | Pill khung giờ (`Sáng / Trưa / Chiều / Tối / Đêm`) | Vị trí GPS (ví dụ: *"Cầu Giấy, Hà Nội"* + nút đổi vị trí) | 1 dòng gợi ý bối cảnh (*"Trời mưa 21°C — hợp lẩu ấm hoặc café acoustic"*).
- **States:** `Loading`: shimmer bar nhiệt độ + GPS; `Error`: fallback sang thời tiết mặc định Hà Nội + nút "Thử lại GPS".

### 5.2. `MoodPicker`
- **Anatomy:** Nhóm chip 1 chạm (`rounded-full`, chiều cao tối thiểu `44px`, padding `0 16px`, `gap-2`), cuộn ngang có fade-edge trên mobile hoặc wrap trên desktop.
- **7 Tâm trạng chuẩn:** `Thư giãn` · `Nạp năng lượng` · `Hẹn hò` · `Tụ tập` · `Chạy deadline` · `Chữa lành` · `Thoải mái` (mỗi chip kèm 1 icon Lucide tinh giản `16px`).
- **States:** `Default`: nền `--bg-surface`, viền `--border-subtle`; `Selected`: nền `--brand-primary-strong`, chữ `#FFFFFF`, shadow nhẹ; `Disabled`: khóa khi đang lọc QuickPick.

### 5.3. `BudgetSlider`
- **Anatomy:** Header hiển thị nhãn *"Ngân sách / người"* + giá trị hiện tại (`JetBrains Mono`, ví dụ `150.000đ`). Thanh kéo range custom (track `6px`, thumb `24px` với hit-area `44px`) + hàng 4 preset pill nhanh: `50k`, `150k`, `300k`, `500k+`.
- **States:** Preset active đồng bộ tức thì với vị trí thumb; `Focus-visible` có ring rõ quanh thumb.

### 5.4. `PlaceCard`
- **Anatomy:** Container `rounded-2xl`, nền `--bg-surface`, `--shadow-card`, viền `1px solid var(--border-subtle)`.
  1. **Media (`16:10`):** Ảnh cover `object-cover`, góc trên trái gắn Category Pill (`Ăn` / `Uống` / `Cảnh đẹp`, nền kính mờ `backdrop-blur-md`), góc trên phải gắn khoảng cách (`1.2 km`).
  2. **Context Reason Strip:** 1 dòng nền `--bg-subtle` có icon sparkle giải thích lý do phù hợp (*"Hợp trời mưa & tâm trạng Chữa lành · Cách bạn 5 phút"*).
  3. **Body:** Tên quán (`H3`), địa chỉ ngắn, giờ mở cửa (`--status-success`), và **`PriceBadge` 2 tầng** (Tầng 1: `~120k/người` đậm; Tầng 2: `"Đã gồm gửi xe · Xem chi tiết"`).
  4. **Footer CTA:** Nút chính `"Chỉ đường Google Maps"` (`min-h-[44px]`, `--brand-primary-strong`) + nút phụ `"Chi tiết giá"` / `"Lưu"`.
- **States:** `Hover` (desktop): `translateY(-2px)` + viền `--border-strong`; `Skeleton`: khối ảnh 16:10 + 3 thanh shimmer; `Empty` (danh sách rỗng): minh họa gọn + gợi ý nới rộng ngân sách/bán kính.

### 5.5. `PriceBreakdownCard`
- **Anatomy:** Card `rounded-2xl` bên trong trang chi tiết / bottom sheet. Bảng 2 cột (`Label` trái, `JetBrains Mono` phải, `tabular-nums`):
  - Vé vào cổng (`Miễn phí` hoặc `30.000đ`)
  - Phí gửi xe (`5.000đ – 10.000đ`)
  - Ăn / uống trung bình (`80.000đ – 150.000đ`)
  - Phụ thu cuối tuần / lễ (gắn icon `--status-warning` nếu có)
  - Dòng **Tổng ước tính / người** nổi bật + Footer badge `--status-verified`: `"Cập nhật X ngày trước"` + nút báo giá sai.

### 5.6. `QuickPickButton` ("Chốt nhanh 30 giây")
- **Anatomy:** Nút CTA đặc trưng (`rounded-full`, `min-h-[48px]`, padding `0 24px`), gradient nhẹ từ `--brand-primary-strong` sang `--brand-accent`, chữ `#FFFFFF` bold + icon tia chớp/xúc xắc.
- **Interaction:** Chạm vào kích hoạt hiệu ứng shuffle ngắn (`240ms`) và mở ngay card gợi ý Top 1 phù hợp nhất với nút `"Chốt đi luôn"` hoặc `"Đổi quán khác"`.

### 5.7. `AuthCard`
- **Anatomy:** Card tối giản `max-w-[420px]`, `rounded-3xl`, padding `24px–32px`, tab chuyển đổi mượt giữa **Đăng nhập** và **Đăng ký**. Input `min-h-[44px]`, `rounded-xl`, label luôn hiển thị trên input (không chỉ dùng placeholder), hỗ trợ hiện/ẩn mật khẩu.
- **Validation:** Báo lỗi inline ngay dưới trường nhập (`--status-danger` + icon cảnh báo), nút submit chuyển sang trạng thái `Loading` với spinner và vô hiệu hóa double-submit.

---

## 6. Motion & Micro-interaction Guidelines

Chuyển động chỉ dùng để dẫn hướng chú ý, phản hồi tương tác và giữ ngữ cảnh không gian — **không trang trí gây chậm thao tác**.

| Loại chuyển động | Duration | Easing Curve | Ứng dụng cụ thể |
| :--- | :--- | :--- | :--- |
| **Micro-interaction** | `150ms` | `cubic-bezier(0.2, 0, 0, 1)` | Chip select, button press (`scale 0.98`), hover elevation |
| **Modal / Sheet / Drawer** | `240ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | Mở `PriceBreakdownCard`, Mobile Map Sheet, QuickPick result |
| **Weather Theme Switch** | `300ms` | `ease-out` | Chuyển đổi `background-color`, `border-color`, `color` giữa 3 theme |
| **Skeleton Shimmer** | `1400ms` | `linear infinite` | Trạng thái đang tải GPS / danh sách quán |

- **Bắt buộc tôn trọng Reduced Motion:**
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      transition-duration: 0.01ms !important;
    }
  }
  ```

---

## 7. Stitch Generation Prompt Hints

- **English (for Google Stitch):**
  > Clean modern Vietnamese lifestyle web & mobile app named **MoodGo** (Context-Aware Food, Drink & Hangout Assistant). Weather-adaptive theme palette: Cool Mint Emerald (`#059669`, `#10B981`, canvas `#F8FAFC`), Rainy Warm Amber (`#D97706`, `#EA580C`, canvas `#FFFBEB`), or Hot Ocean Sky (`#0284C7`, `#0EA5E9`, canvas `#F0F9FF`). Crisp typography using `Plus Jakarta Sans` headings, `Be Vietnam Pro` body, and `JetBrains Mono` tabular numbers for VND prices. Soft `rounded-2xl` cards, subtle layered shadows, pill-shaped 1-tap mood chips, transparent 2-tier price badges, and a standout `"Chốt nhanh 30 giây"` pill CTA. Mobile-first single-column layout with bottom bar; Desktop 1280px split-view with scrollable cards on the left and interactive Leaflet map on the right. High contrast WCAG AA, airy whitespace, zero clutter.

- **Tiếng Việt (Tóm tắt định hướng trực quan):**
  > Ứng dụng phong cách sống Việt Nam hiện đại, tươi mới và tinh gọn (**MoodGo**). Bảng màu biến đổi thông minh theo thời tiết (Xanh ngọc mát mẻ / Hổ phách ấm ngày mưa / Xanh biển dịu ngày nắng), bo góc `rounded-2xl`, đổ bóng nhẹ thoáng mắt, hiển thị giá VND minh bạch dạng số đơn cách và chip chọn tâm trạng 1 chạm dễ dùng bằng một tay trên điện thoại, đồng thời tối ưu chia đôi màn hình kèm bản đồ trên máy tính.
