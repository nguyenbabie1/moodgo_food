# MoodGo Entity Relationship Diagram (ERD) & Database Architecture

Tài liệu thiết kế mô hình dữ liệu quan hệ cho **MoodGo** (PostgreSQL 16 + PostGIS 3.4, SRS v1.0 — F01 / D01–D04).

- **Migration khởi tạo:** `backend/src/main/resources/db/migration/V1__init_schema.sql`
- **Seed từ điển tag:** `backend/src/main/resources/db/migration/V2__seed_context_tags.sql`
- **Rollback script:** `docs/rollback/V1__rollback.sql`

---

## 1. Sơ đồ ERD (11 nhóm bảng — 13 bảng vật lý)

```mermaid
erDiagram
    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar role
        integer reputation_score
        jsonb preferences_json
        timestamptz created_at
        timestamptz updated_at
    }

    places {
        uuid id PK
        varchar name
        varchar category
        geography location "Point, 4326"
        text address
        varchar district
        jsonb open_hours_json
        integer avg_price_min
        integer avg_price_max
        integer entrance_fee
        integer parking_fee
        text google_maps_url
        text cover_image_key
        numeric avg_rating
        integer review_count
        varchar status
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    context_tags {
        bigserial id PK
        varchar code UK
        varchar group_type
        varchar label_vi
    }

    place_tags {
        uuid place_id PK,FK
        bigint tag_id PK,FK
        numeric weight
    }

    place_price_updates {
        uuid id PK
        uuid place_id FK
        uuid user_id FK
        integer entrance_fee
        integer parking_fee
        integer avg_spend_per_person
        integer weekend_surcharge
        text proof_image_key
        integer confirm_count
        timestamptz created_at
    }

    place_reviews {
        uuid id PK
        uuid place_id FK
        uuid user_id FK
        smallint rating
        jsonb criteria_json
        text comment
        integer actual_spent
        text receipt_image_key
        varchar receipt_sha256 "Partial UK"
        boolean is_verified_visit
        timestamptz created_at
        timestamptz updated_at
    }

    user_checkins {
        uuid id PK
        uuid user_id FK
        uuid place_id FK
        varchar weather_bucket
        varchar mood_code
        integer actual_spent
        text note
        timestamptz visited_at
    }

    user_collections {
        uuid id PK
        uuid user_id FK
        varchar name
        varchar type
        varchar share_slug UK
        boolean is_public
        timestamptz created_at
        timestamptz updated_at
    }

    collection_items {
        uuid collection_id PK,FK
        uuid place_id PK,FK
        text note
        timestamptz added_at
    }

    day_plans {
        uuid id PK
        uuid user_id FK
        varchar title
        integer total_budget
        integer estimated_total
        varchar weather_context
        varchar mood
        varchar share_slug UK
        timestamptz created_at
        timestamptz updated_at
    }

    day_plan_items {
        uuid id PK
        uuid plan_id FK
        uuid place_id FK
        smallint slot_order
        varchar time_slot
        integer estimated_cost
    }

    vote_rooms {
        uuid id PK
        varchar room_code UK
        uuid host_user_id FK
        varchar title
        integer max_budget
        geography center_point "Point, 4326"
        numeric radius_km
        varchar status
        timestamptz expires_at
        timestamptz created_at
    }

    vote_room_candidates {
        uuid id PK
        uuid room_id FK
        uuid place_id FK
        integer vote_count
        integer veto_count
        boolean is_vetoed
    }

    users ||--o{ places : "creates (SET NULL)"
    users ||--o{ place_price_updates : "submits (SET NULL)"
    users ||--o{ place_reviews : "writes (SET NULL)"
    users ||--o{ user_checkins : "logs (CASCADE)"
    users ||--o{ user_collections : "owns (CASCADE)"
    users ||--o{ day_plans : "creates (CASCADE)"
    users ||--o{ vote_rooms : "hosts (SET NULL)"

    places ||--o{ place_tags : "tagged_with (CASCADE)"
    context_tags ||--o{ place_tags : "classifies (CASCADE)"

    places ||--o{ place_price_updates : "has_price_history (CASCADE)"
    places ||--o{ place_reviews : "receives (CASCADE)"
    places ||--o{ user_checkins : "visited_at (CASCADE)"
    places ||--o{ collection_items : "saved_in (CASCADE)"
    places ||--o{ day_plan_items : "scheduled_in (RESTRICT)"
    places ||--o{ vote_room_candidates : "nominated_in (RESTRICT)"

    user_collections ||--o{ collection_items : "contains (CASCADE)"
    day_plans ||--o{ day_plan_items : "has_slots (CASCADE)"
    vote_rooms ||--o{ vote_room_candidates : "has_candidates (CASCADE)"
```

---

## 2. Chú thích kỹ thuật trọng yếu

### 2.1. Dữ liệu không gian (`GEOGRAPHY(Point, 4326)`) & GIST Index
- Các cột `places.location` và `vote_rooms.center_point` sử dụng kiểu `GEOGRAPHY(Point, 4326)` (hệ tọa độ WGS 84, thứ tự `ST_MakePoint(longitude, latitude)`).
- Kiểu `GEOGRAPHY` tính khoảng cách trực tiếp theo **mét** trên mặt cầu Trái Đất (`ST_DWithin(location, :point, :radiusMeters)` và `ST_Distance`), không cần chuyển đổi thủ công từ độ sang mét.
- Đánh index **GiST**:
  - `idx_places_location_gist ON places USING GIST (location)` — tăng tốc truy vấn bán kính & sắp xếp khoảng cách gần nhất.
  - `idx_vote_rooms_center_point_gist ON vote_rooms USING GIST (center_point) WHERE center_point IS NOT NULL`.

### 2.2. Tìm kiếm mờ tiếng Việt (`pg_trgm` + `unaccent`) & GIN Index
- Kích hoạt extensions `pg_trgm` và `unaccent`.
- Đánh index **GIN trigram**: `idx_places_name_trgm ON places USING GIN (name gin_trgm_ops)` hỗ trợ tìm kiếm `ILIKE '%...%'` và độ tương đồng `similarity(name, ...)` hiệu năng cao.

### 2.3. Cột bán cấu trúc (`JSONB`)
- `users.preferences_json`: lưu tùy chọn mặc định của người dùng (ngân sách quen thuộc, bán kính di chuyển, tag ưa thích).
- `places.open_hours_json`: lưu khung giờ mở/đóng cửa theo ngày trong tuần (`mon`..`sun`).
- `place_reviews.criteria_json`: lưu điểm chi tiết theo tiêu chí (đồ ăn/uống, không gian, phục vụ, giá cả).

### 2.4. Chống trùng hóa đơn bằng Partial Unique Index (`receipt_sha256`)
- `place_reviews.receipt_sha256` lưu mã băm SHA-256 (64 ký tự hex) của ảnh hóa đơn tải lên để xác thực lượt ghé thăm (`is_verified_visit = TRUE`).
- Sử dụng **Partial Unique Index**:
  ```sql
  CREATE UNIQUE INDEX uq_place_reviews_receipt_sha256
      ON place_reviews (receipt_sha256)
      WHERE receipt_sha256 IS NOT NULL;
  ```
- Cho phép nhiều review không đính kèm hóa đơn (`receipt_sha256 IS NULL`), nhưng chặn tuyệt đối việc dùng lại cùng một ảnh hóa đơn để gian lận điểm uy tín.

### 2.5. Quy ước toàn vẹn dữ liệu & Tiền tệ
- Mọi giá trị tiền tệ (`avg_price_min`, `avg_price_max`, `entrance_fee`, `parking_fee`, `avg_spend_per_person`, `weekend_surcharge`, `actual_spent`, `total_budget`, `estimated_total`, `estimated_cost`, `max_budget`) lưu bằng kiểu số nguyên `INTEGER` (đơn vị VND), kèm ràng buộc `CHECK (>= 0)` — không dùng `FLOAT`/`DOUBLE`.
- Mọi mốc thời gian sử dụng `TIMESTAMPTZ` (UTC-aware).
- Trigger `set_updated_at()` tự động cập nhật `updated_at = NOW()` trước mỗi thao tác `UPDATE` trên các bảng có cột `updated_at`.

### 2.6. Chiến lược Sao lưu & Rollback
- **Trước khi chạy migration trên môi trường Staging/Production:** luôn chụp snapshot/logical backup bằng `pg_dump --format=custom --no-owner` trước khi áp dụng Flyway migration.
- **Rollback:** sử dụng [V1__rollback.sql](./rollback/V1__rollback.sql) (xóa bảng theo đúng thứ tự ngược phụ thuộc khóa ngoại) khi cần quay lui phiên bản khởi tạo trên môi trường dev/staging.
