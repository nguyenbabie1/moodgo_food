-- =============================================================================
-- Flyway Migration V4: User Profile Avatar/Bio/LastLogin & User Access Logs
-- PostgreSQL 16
-- Rollback script: docs/rollback/V4__rollback.sql
-- =============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio VARCHAR(240);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS user_access_logs (
    id          BIGSERIAL    PRIMARY KEY,
    user_id     UUID         REFERENCES users(id) ON DELETE SET NULL,
    email       VARCHAR(255),
    action      VARCHAR(40)  NOT NULL,
    ip_address  VARCHAR(64),
    user_agent  VARCHAR(300),
    path        VARCHAR(200),
    status_code SMALLINT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_access_logs_created_at
    ON user_access_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_access_logs_user_created
    ON user_access_logs (user_id, created_at DESC);
