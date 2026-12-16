-- =============================================================================
-- Rollback Script for V3__seed_hanoi_places.sql
-- Removes all system-seeded Hanoi places (created_by IS NULL) and their
-- mapped place_tags (cascaded via FK ON DELETE CASCADE).
-- WARNING: Always take a pg_dump backup before running in any shared environment.
-- =============================================================================

BEGIN;

-- 1. Remove dependent references from tables with ON DELETE RESTRICT
--    so that deleting seeded places does not fail on foreign key constraints.
DELETE FROM vote_room_candidates
WHERE place_id IN (
    SELECT id FROM places WHERE created_by IS NULL
);

DELETE FROM day_plan_items
WHERE place_id IN (
    SELECT id FROM places WHERE created_by IS NULL
);

-- 2. Delete all system-seeded places (created_by IS NULL).
--    Associated rows in place_tags, place_price_updates, place_reviews,
--    user_checkins, and collection_items are automatically removed via ON DELETE CASCADE.
DELETE FROM places
WHERE created_by IS NULL;

-- 3. Optional: If rolling back Flyway schema history manually, uncomment:
-- DELETE FROM flyway_schema_history WHERE version = '3';

COMMIT;
