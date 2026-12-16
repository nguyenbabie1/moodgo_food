-- =============================================================================
-- Flyway Migration V1: MoodGo Initial Database Schema
-- PostgreSQL 16 + PostGIS 3.4
-- Covers all 11 core table groups (13 physical tables) per SRS MoodGo v1.0.
-- Rollback script: docs/rollback/V1__rollback.sql
-- =============================================================================

-- 1. Required Extensions
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Reusable trigger function for updated_at columns
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- =============================================================================
-- Group 1: users
-- =============================================================================
CREATE TABLE users (
    id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    email            VARCHAR(255) NOT NULL UNIQUE,
    password_hash    VARCHAR(255) NOT NULL,
    full_name        VARCHAR(120) NOT NULL,
    role             VARCHAR(20)  NOT NULL DEFAULT 'USER'
        CONSTRAINT chk_users_role CHECK (role IN ('USER', 'ADMIN')),
    reputation_score INTEGER      NOT NULL DEFAULT 0
        CONSTRAINT chk_users_reputation_non_negative CHECK (reputation_score >= 0),
    preferences_json JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- Group 2: places
-- =============================================================================
CREATE TABLE places (
    id              UUID                   PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(200)           NOT NULL,
    category        VARCHAR(20)            NOT NULL
        CONSTRAINT chk_places_category CHECK (category IN ('FOOD', 'DRINK', 'SCENIC')),
    location        GEOGRAPHY(Point, 4326) NOT NULL,
    address         TEXT                   NOT NULL,
    district        VARCHAR(100),
    open_hours_json JSONB                  NOT NULL DEFAULT '{}'::jsonb,
    avg_price_min   INTEGER                NOT NULL DEFAULT 0
        CONSTRAINT chk_places_avg_price_min CHECK (avg_price_min >= 0),
    avg_price_max   INTEGER                NOT NULL DEFAULT 0
        CONSTRAINT chk_places_avg_price_max CHECK (avg_price_max >= avg_price_min),
    entrance_fee    INTEGER                NOT NULL DEFAULT 0
        CONSTRAINT chk_places_entrance_fee CHECK (entrance_fee >= 0),
    parking_fee     INTEGER                NOT NULL DEFAULT 0
        CONSTRAINT chk_places_parking_fee CHECK (parking_fee >= 0),
    google_maps_url TEXT,
    cover_image_key TEXT,
    avg_rating      NUMERIC(3, 2)          NOT NULL DEFAULT 0.00
        CONSTRAINT chk_places_avg_rating CHECK (avg_rating >= 0.00 AND avg_rating <= 5.00),
    review_count    INTEGER                NOT NULL DEFAULT 0
        CONSTRAINT chk_places_review_count CHECK (review_count >= 0),
    status          VARCHAR(20)            NOT NULL DEFAULT 'ACTIVE'
        CONSTRAINT chk_places_status CHECK (status IN ('PENDING', 'ACTIVE', 'REJECTED', 'ARCHIVED')),
    created_by      UUID                   REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ            NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ            NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_places_updated_at
    BEFORE UPDATE ON places
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_places_location_gist
    ON places USING GIST (location);

CREATE INDEX idx_places_name_trgm
    ON places USING GIN (name gin_trgm_ops);

CREATE INDEX idx_places_status_category
    ON places (status, category);

CREATE INDEX idx_places_district
    ON places (district)
    WHERE district IS NOT NULL;

CREATE INDEX idx_places_created_by
    ON places (created_by)
    WHERE created_by IS NOT NULL;

-- =============================================================================
-- Group 3: context_tags
-- =============================================================================
CREATE TABLE context_tags (
    id         BIGSERIAL    PRIMARY KEY,
    code       VARCHAR(50)  NOT NULL UNIQUE,
    group_type VARCHAR(20)  NOT NULL
        CONSTRAINT chk_context_tags_group_type CHECK (group_type IN ('WEATHER', 'MOOD', 'TIME', 'FEATURE')),
    label_vi   VARCHAR(100) NOT NULL
);

CREATE INDEX idx_context_tags_group_type
    ON context_tags (group_type);

-- =============================================================================
-- Group 4: place_tags
-- =============================================================================
CREATE TABLE place_tags (
    place_id UUID          NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    tag_id   BIGINT        NOT NULL REFERENCES context_tags(id) ON DELETE CASCADE,
    weight   NUMERIC(3, 2) NOT NULL DEFAULT 1.00
        CONSTRAINT chk_place_tags_weight CHECK (weight >= 0 AND weight <= 1),
    PRIMARY KEY (place_id, tag_id)
);

CREATE INDEX idx_place_tags_tag_id
    ON place_tags (tag_id);

-- =============================================================================
-- Group 5: place_price_updates
-- =============================================================================
CREATE TABLE place_price_updates (
    id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    place_id             UUID        NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    user_id              UUID        REFERENCES users(id) ON DELETE SET NULL,
    entrance_fee         INTEGER     NOT NULL DEFAULT 0
        CONSTRAINT chk_price_updates_entrance_fee CHECK (entrance_fee >= 0),
    parking_fee          INTEGER     NOT NULL DEFAULT 0
        CONSTRAINT chk_price_updates_parking_fee CHECK (parking_fee >= 0),
    avg_spend_per_person INTEGER     NOT NULL
        CONSTRAINT chk_price_updates_avg_spend CHECK (avg_spend_per_person >= 0),
    weekend_surcharge    INTEGER     NOT NULL DEFAULT 0
        CONSTRAINT chk_price_updates_weekend_surcharge CHECK (weekend_surcharge >= 0),
    proof_image_key      TEXT,
    confirm_count        INTEGER     NOT NULL DEFAULT 0
        CONSTRAINT chk_price_updates_confirm_count CHECK (confirm_count >= 0),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_place_price_updates_place_created
    ON place_price_updates (place_id, created_at DESC);

CREATE INDEX idx_place_price_updates_user_id
    ON place_price_updates (user_id)
    WHERE user_id IS NOT NULL;

-- =============================================================================
-- Group 6: place_reviews
-- =============================================================================
CREATE TABLE place_reviews (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    place_id          UUID        NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    user_id           UUID        REFERENCES users(id) ON DELETE SET NULL,
    rating            SMALLINT    NOT NULL
        CONSTRAINT chk_place_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    criteria_json     JSONB       NOT NULL DEFAULT '{}'::jsonb,
    comment           TEXT,
    actual_spent      INTEGER
        CONSTRAINT chk_place_reviews_actual_spent CHECK (actual_spent IS NULL OR actual_spent >= 0),
    receipt_image_key TEXT,
    receipt_sha256    VARCHAR(64),
    is_verified_visit BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_place_reviews_updated_at
    BEFORE UPDATE ON place_reviews
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- Prevent duplicate receipt uploads while allowing NULL receipts
CREATE UNIQUE INDEX uq_place_reviews_receipt_sha256
    ON place_reviews (receipt_sha256)
    WHERE receipt_sha256 IS NOT NULL;

CREATE INDEX idx_place_reviews_place_created
    ON place_reviews (place_id, created_at DESC);

CREATE INDEX idx_place_reviews_user_id
    ON place_reviews (user_id)
    WHERE user_id IS NOT NULL;

-- =============================================================================
-- Group 7: user_checkins
-- =============================================================================
CREATE TABLE user_checkins (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    place_id       UUID        NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    weather_bucket VARCHAR(30),
    mood_code      VARCHAR(50),
    actual_spent   INTEGER
        CONSTRAINT chk_user_checkins_actual_spent CHECK (actual_spent IS NULL OR actual_spent >= 0),
    note           TEXT,
    visited_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_checkins_user_visited
    ON user_checkins (user_id, visited_at DESC);

CREATE INDEX idx_user_checkins_place_id
    ON user_checkins (place_id);

-- =============================================================================
-- Group 8: user_collections
-- =============================================================================
CREATE TABLE user_collections (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(120) NOT NULL,
    type       VARCHAR(20)  NOT NULL
        CONSTRAINT chk_user_collections_type CHECK (type IN ('WISHLIST', 'CUSTOM')),
    share_slug VARCHAR(100) UNIQUE,
    is_public  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_user_collections_updated_at
    BEFORE UPDATE ON user_collections
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_user_collections_user_id
    ON user_collections (user_id);

-- =============================================================================
-- Group 9: collection_items
-- =============================================================================
CREATE TABLE collection_items (
    collection_id UUID        NOT NULL REFERENCES user_collections(id) ON DELETE CASCADE,
    place_id      UUID        NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    note          TEXT,
    added_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (collection_id, place_id)
);

CREATE INDEX idx_collection_items_place_id
    ON collection_items (place_id);

-- =============================================================================
-- Group 10: day_plans & day_plan_items
-- =============================================================================
CREATE TABLE day_plans (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title           VARCHAR(160) NOT NULL,
    total_budget    INTEGER      NOT NULL
        CONSTRAINT chk_day_plans_total_budget CHECK (total_budget >= 0),
    estimated_total INTEGER      NOT NULL DEFAULT 0
        CONSTRAINT chk_day_plans_estimated_total CHECK (estimated_total >= 0),
    weather_context VARCHAR(50),
    mood            VARCHAR(50),
    share_slug      VARCHAR(100) UNIQUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_day_plans_updated_at
    BEFORE UPDATE ON day_plans
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_day_plans_user_created
    ON day_plans (user_id, created_at DESC);

CREATE TABLE day_plan_items (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id        UUID        NOT NULL REFERENCES day_plans(id) ON DELETE CASCADE,
    place_id       UUID        NOT NULL REFERENCES places(id) ON DELETE RESTRICT,
    slot_order     SMALLINT    NOT NULL
        CONSTRAINT chk_day_plan_items_slot_order CHECK (slot_order >= 1),
    time_slot      VARCHAR(20) NOT NULL
        CONSTRAINT chk_day_plan_items_time_slot CHECK (time_slot IN ('MORNING', 'LUNCH', 'AFTERNOON', 'EVENING')),
    estimated_cost INTEGER     NOT NULL DEFAULT 0
        CONSTRAINT chk_day_plan_items_estimated_cost CHECK (estimated_cost >= 0),
    CONSTRAINT uq_day_plan_items_plan_slot UNIQUE (plan_id, slot_order)
);

CREATE INDEX idx_day_plan_items_place_id
    ON day_plan_items (place_id);

-- =============================================================================
-- Group 11: vote_rooms & vote_room_candidates
-- =============================================================================
CREATE TABLE vote_rooms (
    id           UUID                   PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code    VARCHAR(12)            NOT NULL UNIQUE,
    host_user_id UUID                   REFERENCES users(id) ON DELETE SET NULL,
    title        VARCHAR(160),
    max_budget   INTEGER                NOT NULL
        CONSTRAINT chk_vote_rooms_max_budget CHECK (max_budget >= 0),
    center_point GEOGRAPHY(Point, 4326),
    radius_km    NUMERIC(4, 1)          NOT NULL DEFAULT 3.0
        CONSTRAINT chk_vote_rooms_radius_km CHECK (radius_km > 0),
    status       VARCHAR(20)            NOT NULL DEFAULT 'OPEN'
        CONSTRAINT chk_vote_rooms_status CHECK (status IN ('OPEN', 'CLOSED', 'EXPIRED')),
    expires_at   TIMESTAMPTZ            NOT NULL,
    created_at   TIMESTAMPTZ            NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vote_rooms_host_user_id
    ON vote_rooms (host_user_id)
    WHERE host_user_id IS NOT NULL;

CREATE INDEX idx_vote_rooms_open_expires
    ON vote_rooms (expires_at)
    WHERE status = 'OPEN';

CREATE INDEX idx_vote_rooms_center_point_gist
    ON vote_rooms USING GIST (center_point)
    WHERE center_point IS NOT NULL;

CREATE TABLE vote_room_candidates (
    id         UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id    UUID    NOT NULL REFERENCES vote_rooms(id) ON DELETE CASCADE,
    place_id   UUID    NOT NULL REFERENCES places(id) ON DELETE RESTRICT,
    vote_count INTEGER NOT NULL DEFAULT 0
        CONSTRAINT chk_vote_candidates_vote_count CHECK (vote_count >= 0),
    veto_count INTEGER NOT NULL DEFAULT 0
        CONSTRAINT chk_vote_candidates_veto_count CHECK (veto_count >= 0),
    is_vetoed  BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_vote_room_candidates_room_place UNIQUE (room_id, place_id)
);

CREATE INDEX idx_vote_room_candidates_place_id
    ON vote_room_candidates (place_id);
