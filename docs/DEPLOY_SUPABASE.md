# Hướng dẫn chạy MoodGo Online 0đ trên Supabase + Upstash + Render + Vercel

Kiến trúc này giúp bạn **đưa MoodGo lên online miễn phí ngay lập tức** để người khác trải nghiệm, **vừa code F06–F09 vừa tự động cập nhật**, và **chuyển sang VPS sau này trong 5 phút** mà không phải viết lại code.

---

## Tổng quan kiến trúc 0đ

| Thành phần | Dịch vụ 0đ | Vai trò |
| :--- | :--- | :--- |
| **Database (PostgreSQL + PostGIS)** | **Supabase Free** | Lưu 13 bảng + 160 quán Hà Nội + lịch trình người dùng |
| **Storage ảnh quán / bảng giá** | **Supabase Storage (S3)** | Thay MinIO local (1 GB miễn phí) |
| **Redis Cache (Thời tiết 0.02°)** | **Upstash Redis Free** | Cache Open-Meteo API qua TLS |
| **Backend (Spring Boot 3.3)** | **Render Free (Docker)** | Chạy `moodgo/backend/Dockerfile` từ GitHub |
| **Frontend (React 18 + Vite)** | **Vercel Free** | Chạy `moodgo/frontend` với link `https://...vercel.app` |

---

## Bước 1 — Tạo Database & Storage trên Supabase (5 phút)

1. Vào [supabase.com](https://supabase.com) → Đăng nhập bằng GitHub → **New Project** (chọn Region **Southeast Asia (Singapore) — `ap-southeast-1`** cho nhanh từ Việt Nam, lưu lại mật khẩu DB).
2. **Bật 3 Extension cần thiết:**
   - Vào **Database → Extensions**, bật lần lượt:
     - `postgis`
     - `unaccent`
     - `pg_trgm`
     - `pgcrypto`
3. **Lấy chuỗi kết nối JDBC (Session Pooler — hỗ trợ IPv4):**
   - Bấm nút **Connect** trên thanh trên cùng → chọn tab **ORMs / Connection String** → chọn **Session pooler** (cổng `5432`, KHÔNG chọn Direct vì Direct chỉ có IPv6).
   - Chuyển sang dạng JDBC cho Spring Boot (nhớ thêm `currentSchema=public,extensions`):
     ```text
     SPRING_DATASOURCE_URL=jdbc:postgresql://aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require&currentSchema=public,extensions
     SPRING_DATASOURCE_USERNAME=postgres.<PROJECT_REF>
     SPRING_DATASOURCE_PASSWORD=<MẬT_KHẨU_DB_CỦA_BẠN>
     ```
4. **Tạo Bucket lưu ảnh & lấy S3 Access Key:**
   - Vào **Storage → New bucket** → đặt tên chính xác: `moodgo-media` (để Private cũng được vì ảnh đi qua `/api/media/{key}` của Backend).
   - Vào **Project Settings → Storage → S3 Access Keys → New access key**, lưu lại:
     ```text
     MINIO_ENDPOINT=https://<PROJECT_REF>.storage.supabase.co/storage/v1/s3
     MINIO_REGION=ap-southeast-1
     MINIO_BUCKET=moodgo-media
     MINIO_ROOT_USER=<S3_ACCESS_KEY_ID>
     MINIO_ROOT_PASSWORD=<S3_SECRET_ACCESS_KEY>
     MINIO_AUTO_CREATE_BUCKET=false
     ```

---

## Bước 2 — Tạo Redis Cache miễn phí trên Upstash (2 phút)

1. Vào [upstash.com](https://upstash.com) → Đăng nhập GitHub → **Create Database** (Region Singapore).
2. Lấy thông tin kết nối TLS:
   ```text
   REDIS_HOST=<xxx>.upstash.io
   REDIS_PORT=6379
   REDIS_USERNAME=default
   REDIS_PASSWORD=<UPSTASH_PASSWORD>
   REDIS_SSL_ENABLED=true
   ```
   *(Nếu chưa tạo Upstash ngay, Backend vẫn chạy bình thường vì `WeatherService` tự fallback khi không kết nối được Redis — chỉ là mỗi lần xem thời tiết sẽ gọi thẳng Open-Meteo thay vì đọc cache.)*

---

## Bước 3 — Deploy Backend Spring Boot lên Render (4 phút)

1. Vào [render.com](https://render.com) → Đăng nhập GitHub → **New + → Web Service**.
2. Chọn repo `nguyenbabie1/moodgo_food` → cấu hình:
   - **Root Directory:** `backend`
   - **Runtime:** `Docker` (Render tự đọc `backend/Dockerfile`)
   - **Region:** `Singapore`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/api/health`
3. Thêm **Environment Variables** trên Render:
   ```text
   SPRING_PROFILES_ACTIVE=prod
   SPRING_DATASOURCE_URL=jdbc:postgresql://aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require&currentSchema=public,extensions
   SPRING_DATASOURCE_USERNAME=postgres.<PROJECT_REF>
   SPRING_DATASOURCE_PASSWORD=<MẬT_KHẨU_DB>
   DB_POOL_MAX_SIZE=5
   DB_POOL_MIN_IDLE=1
   JWT_SECRET=<CHUỖI_NGẪU_NHIÊN_TỐI_THIỂU_48_KÝ_TỰ>
   CORS_ALLOWED_ORIGINS=https://<TÊN-APP-VERCEL-CỦA-BẠN>.vercel.app,http://localhost:5173
   REDIS_HOST=<xxx>.upstash.io
   REDIS_PORT=6379
   REDIS_USERNAME=default
   REDIS_PASSWORD=<UPSTASH_PASSWORD>
   REDIS_SSL_ENABLED=true
   MINIO_ENDPOINT=https://<PROJECT_REF>.storage.supabase.co/storage/v1/s3
   MINIO_REGION=ap-southeast-1
   MINIO_BUCKET=moodgo-media
   MINIO_ROOT_USER=<S3_ACCESS_KEY_ID>
   MINIO_ROOT_PASSWORD=<S3_SECRET_ACCESS_KEY>
   MINIO_AUTO_CREATE_BUCKET=false
   ```
4. Bấm **Create Web Service**. Lần đầu Flyway sẽ tự tạo đủ 13 bảng + seed 160 địa điểm Hà Nội vào Supabase!
5. Kiểm tra: mở `https://<ten-service>.onrender.com/api/health` thấy `{"success":true,...}` là thành công.

---

## Bước 4 — Khóa bảo mật RLS trên Supabase & Tạo tài khoản Admin (1 phút)

1. Sau khi Render chạy xanh và Flyway tạo xong bảng, vào **Supabase Dashboard → SQL Editor**.
2. Copy & chạy file `docs/supabase-rls-hardening.sql` để khóa truy cập trực tiếp PostgREST `anon/authenticated`.
3. Đăng ký 1 tài khoản trên web online, rồi chạy lệnh sau trong SQL Editor để cấp quyền Admin:
   ```sql
   UPDATE public.users SET role = 'ADMIN' WHERE email = 'admin@moodgo.vn';
   ```

---

## Bước 5 — Deploy Frontend React lên Vercel (2 phút)

1. Vào [vercel.com](https://vercel.com) → Đăng nhập GitHub → **Add New Project** → chọn repo `nguyenbabie1/moodgo_food`.
2. Cấu hình:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite` *(Vercel tự nhận và đọc sẵn `frontend/vercel.json`)*
3. Thêm **Environment Variable**:
   ```text
   VITE_API_BASE_URL=https://<ten-service>.onrender.com/api
   ```
4. Bấm **Deploy** → lấy link `https://<ten-app>.vercel.app`!
5. Quay lại Render cập nhật `CORS_ALLOWED_ORIGINS` đúng tên miền Vercel vừa nhận (nếu khác lúc đặt ban đầu).

---

## Quy trình "Vừa làm F06–F09 vừa cập nhật tự động"

- Bạn vẫn code và test thoải mái trên **Docker local**.
- Khi xong từng chức năng mới và đẩy lên GitHub `moodgo_food` (nhánh `main`):
  - **Vercel** tự build giao diện mới sau ~35 giây.
  - **Render** tự build Backend mới & **Flyway** tự chạy migration mới (nếu có) lên Supabase mà **không mất dữ liệu cũ**.

## Chuyển sang VPS sau này (5 phút, Zero Code Change)

1. Dump dữ liệu từ Supabase:
   ```bash
   pg_dump "postgresql://postgres.<PROJECT_REF>:<PASS>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require" -F c -f moodgo_backup.dump
   ```
2. Restore lên PostgreSQL/PostGIS trên VPS (`pg_restore`), chạy `backend/Dockerfile` + MinIO + Redis bằng Docker Compose trên VPS và đổi biến môi trường `.env` về VPS.
