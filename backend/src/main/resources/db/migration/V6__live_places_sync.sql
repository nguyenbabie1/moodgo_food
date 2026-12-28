-- =============================================================================
-- Flyway Migration V6: Live Nationwide Place Sync (Google Places + OSM Overpass)
-- PostgreSQL 16+ / PostGIS
-- Rollback script: docs/rollback/V6__rollback.sql
-- =============================================================================

ALTER TABLE places ADD COLUMN IF NOT EXISTS external_source VARCHAR(30);
ALTER TABLE places ADD COLUMN IF NOT EXISTS external_place_id VARCHAR(160);
ALTER TABLE places ADD COLUMN IF NOT EXISTS province VARCHAR(100);
ALTER TABLE places ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS uq_places_external_source_id
    ON places (external_source, external_place_id)
    WHERE external_source IS NOT NULL AND external_place_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS geo_sync_cells (
    grid_key       VARCHAR(40)  PRIMARY KEY,
    provider       VARCHAR(30)  NOT NULL,
    places_synced  INTEGER      NOT NULL DEFAULT 0,
    synced_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_geo_sync_cells_synced_at
    ON geo_sync_cells (synced_at DESC);
