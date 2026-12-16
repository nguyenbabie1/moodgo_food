-- =============================================================================
-- Rollback Script for V1__init_schema.sql (and V2__seed_context_tags.sql)
-- WARNING: Destructive operation! Drops all MoodGo tables and data.
-- Always take a pg_dump backup before running in any shared environment.
-- =============================================================================

BEGIN;

-- Drop tables in strict reverse foreign-key dependency order
DROP TABLE IF EXISTS vote_room_candidates;
DROP TABLE IF EXISTS vote_rooms;

DROP TABLE IF EXISTS day_plan_items;
DROP TABLE IF EXISTS day_plans;

DROP TABLE IF EXISTS collection_items;
DROP TABLE IF EXISTS user_collections;

DROP TABLE IF EXISTS user_checkins;
DROP TABLE IF EXISTS place_reviews;
DROP TABLE IF EXISTS place_price_updates;

DROP TABLE IF EXISTS place_tags;
DROP TABLE IF EXISTS context_tags;

DROP TABLE IF EXISTS places;
DROP TABLE IF EXISTS users;

-- Drop helper trigger function
DROP FUNCTION IF EXISTS set_updated_at();

-- Optional: Extensions are left intact by default to avoid breaking other schemas.
-- Uncomment only if tearing down a dedicated database completely:
-- DROP EXTENSION IF EXISTS pgcrypto;
-- DROP EXTENSION IF EXISTS pg_trgm;
-- DROP EXTENSION IF EXISTS unaccent;
-- DROP EXTENSION IF EXISTS postgis;

COMMIT;
