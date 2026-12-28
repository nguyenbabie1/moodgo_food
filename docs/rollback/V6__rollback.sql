-- Rollback script for V6__live_places_sync.sql
DROP INDEX IF EXISTS idx_geo_sync_cells_synced_at;
DROP TABLE IF EXISTS geo_sync_cells;
DROP INDEX IF EXISTS uq_places_external_source_id;
ALTER TABLE places DROP COLUMN IF EXISTS last_synced_at;
ALTER TABLE places DROP COLUMN IF EXISTS province;
ALTER TABLE places DROP COLUMN IF EXISTS external_place_id;
ALTER TABLE places DROP COLUMN IF EXISTS external_source;
