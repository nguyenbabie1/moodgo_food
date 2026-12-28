-- =============================================================================
-- Rollback Script for V4__profile_avatar_and_access_logs.sql
-- Removes user_access_logs table and avatar/bio/last_login_at columns on users.
-- WARNING: Always take a pg_dump backup before running in any shared environment.
-- =============================================================================

BEGIN;

DROP TABLE IF EXISTS user_access_logs;

ALTER TABLE users
    DROP COLUMN IF EXISTS last_login_at,
    DROP COLUMN IF EXISTS bio,
    DROP COLUMN IF EXISTS avatar_url;

-- Optional: If rolling back Flyway schema history manually, uncomment:
-- DELETE FROM flyway_schema_history WHERE version = '4';

COMMIT;
