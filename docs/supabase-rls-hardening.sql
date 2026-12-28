-- =============================================================================
-- MoodGo — Supabase PostgREST Hardening (Row Level Security)
-- =============================================================================
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor SAU KHI Spring Boot + Flyway
-- đã khởi chạy thành công và tạo xong 14 bảng + bảng flyway_schema_history.
--
-- Mục đích:
--   Toàn bộ API MoodGo đi qua Spring Boot Backend (xác thực JWT riêng).
--   Bật RLS (không thêm policy permissive cho role anon/authenticated) sẽ khóa
--   hoàn toàn truy cập trực tiếp từ Supabase PostgREST public API, trong khi
--   user `postgres` của Spring Boot Backend (BYPASSRLS) vẫn đọc/ghi bình thường.
-- =============================================================================

ALTER TABLE IF EXISTS public.users                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.places                ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.context_tags          ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.place_tags            ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.place_price_updates   ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.place_reviews         ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_checkins         ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_collections      ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.collection_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.day_plans             ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.day_plan_items        ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.vote_rooms            ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.vote_room_candidates  ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_access_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.geo_sync_cells        ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.flyway_schema_history ENABLE ROW LEVEL SECURITY;

-- Thu hồi quyền trực tiếp của anon & authenticated trên schema public
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- =============================================================================
-- (Tùy chọn) Cấp quyền ADMIN cho tài khoản bạn vừa đăng ký trên web online:
-- Bỏ dấu '--' ở 2 dòng dưới, thay email của bạn rồi chạy riêng.
-- =============================================================================
-- UPDATE public.users
-- SET role = 'ADMIN'
-- WHERE email = 'admin@moodgo.vn';
