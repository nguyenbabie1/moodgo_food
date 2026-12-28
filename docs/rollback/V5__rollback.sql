-- =============================================================================
-- Rollback Script for V5__seed_real_place_images.sql
-- Resets seeded Unsplash cover_image_key values back to NULL without affecting
-- admin-uploaded (/api/media/...) or custom cover images.
-- WARNING: Always take a pg_dump backup before running in any shared environment.
-- =============================================================================

BEGIN;

UPDATE places
SET cover_image_key = NULL
WHERE cover_image_key LIKE 'https://images.unsplash.com/%'
  AND created_by IS NULL;

-- Optional: If rolling back Flyway schema history manually, uncomment:
-- DELETE FROM flyway_schema_history WHERE version = '5';

COMMIT;
