package com.moodgo.places.repository;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.dto.PlaceUpsertRequest;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.entity.PlaceStatus;
import com.moodgo.places.provider.ExternalPlaceCandidate;
import com.moodgo.places.provider.SerperMapsProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Repository
@RequiredArgsConstructor
public class PlaceSpatialRepository {

    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};
    private static final String VI_ACCENTED =
            "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
    private static final String VI_PLAIN =
            "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public List<PlaceRow> findNearby(
            double latitude,
            double longitude,
            double radiusMeters,
            PlaceCategory category,
            Integer maxBudget,
            int limit
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT p.id,
                       p.name,
                       p.category,
                       ST_Y(p.location::geometry) AS latitude,
                       ST_X(p.location::geometry) AS longitude,
                       ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000.0 AS distance_km,
                       p.address,
                       p.district,
                       p.open_hours_json::text AS open_hours_json,
                       p.avg_price_min,
                       p.avg_price_max,
                       p.entrance_fee,
                       p.parking_fee,
                       p.google_maps_url,
                       p.cover_image_key,
                       p.avg_rating,
                       p.review_count,
                       p.status
                FROM places p
                WHERE p.status = 'ACTIVE'
                  AND (p.external_source IS NOT NULL OR p.created_by IS NOT NULL)
                  AND ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, :radiusMeters)
                """);

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("lat", latitude)
                .addValue("lng", longitude)
                .addValue("radiusMeters", radiusMeters)
                .addValue("limit", limit);

        if (category != null) {
            sql.append(" AND p.category = :category");
            params.addValue("category", category.name());
        }
        if (maxBudget != null) {
            sql.append(" AND p.avg_price_min <= :maxBudget");
            params.addValue("maxBudget", maxBudget);
        }

        sql.append("""
                 ORDER BY CASE WHEN p.external_source IN ('SERPER_MAPS', 'GOOGLE_PLACES') THEN 0 ELSE 1 END,
                          ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) ASC,
                          p.avg_rating DESC
                 LIMIT :limit
                """);

        return jdbcTemplate.query(sql.toString(), params, placeRowMapper());
    }

    public Optional<PlaceRow> findByIdWithCoordinates(UUID id, Double latitude, Double longitude) {
        return findByIdWithCoordinates(id, latitude, longitude, true);
    }

    public Optional<PlaceRow> findByIdWithCoordinates(UUID id, Double latitude, Double longitude, boolean activeOnly) {
        boolean hasCoords = latitude != null && longitude != null;
        String distanceSelect = hasCoords
                ? "ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000.0 AS distance_km"
                : "NULL::double precision AS distance_km";
        String statusClause = activeOnly ? " AND p.status = 'ACTIVE'" : "";

        String sql = """
                SELECT p.id,
                       p.name,
                       p.category,
                       ST_Y(p.location::geometry) AS latitude,
                       ST_X(p.location::geometry) AS longitude,
                       %s,
                       p.address,
                       p.district,
                       p.open_hours_json::text AS open_hours_json,
                       p.avg_price_min,
                       p.avg_price_max,
                       p.entrance_fee,
                       p.parking_fee,
                       p.google_maps_url,
                       p.cover_image_key,
                       p.avg_rating,
                       p.review_count,
                       p.status
                FROM places p
                WHERE p.id = :id%s
                """.formatted(distanceSelect, statusClause);

        MapSqlParameterSource params = new MapSqlParameterSource().addValue("id", id);
        if (hasCoords) {
            params.addValue("lat", latitude).addValue("lng", longitude);
        }

        List<PlaceRow> rows = jdbcTemplate.query(sql, params, placeRowMapper());
        return rows.stream().findFirst();
    }

    public List<PlaceRow> findByIdsWithCoordinates(Collection<UUID> ids, boolean activeOnly) {
        if (ids == null || ids.isEmpty()) {
            return Collections.emptyList();
        }
        String statusClause = activeOnly ? " AND p.status = 'ACTIVE'" : "";
        String sql = """
                SELECT p.id,
                       p.name,
                       p.category,
                       ST_Y(p.location::geometry) AS latitude,
                       ST_X(p.location::geometry) AS longitude,
                       NULL::double precision AS distance_km,
                       p.address,
                       p.district,
                       p.open_hours_json::text AS open_hours_json,
                       p.avg_price_min,
                       p.avg_price_max,
                       p.entrance_fee,
                       p.parking_fee,
                       p.google_maps_url,
                       p.cover_image_key,
                       p.avg_rating,
                       p.review_count,
                       p.status
                FROM places p
                WHERE p.id IN (:ids)%s
                """.formatted(statusClause);

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("ids", ids),
                placeRowMapper()
        );
    }

    public Map<UUID, List<PlaceTagDto>> findTagsByPlaceIds(Collection<UUID> placeIds) {
        if (placeIds == null || placeIds.isEmpty()) {
            return Collections.emptyMap();
        }

        String sql = """
                SELECT pt.place_id,
                       ct.code,
                       ct.group_type,
                       ct.label_vi,
                       pt.weight
                FROM place_tags pt
                JOIN context_tags ct ON ct.id = pt.tag_id
                WHERE pt.place_id IN (:placeIds)
                ORDER BY pt.weight DESC, ct.id ASC
                """;

        MapSqlParameterSource params = new MapSqlParameterSource("placeIds", placeIds);
        Map<UUID, List<PlaceTagDto>> result = new LinkedHashMap<>();

        jdbcTemplate.query(sql, params, rs -> {
            UUID placeId = rs.getObject("place_id", UUID.class);
            PlaceTagDto tag = new PlaceTagDto(
                    rs.getString("code"),
                    rs.getString("group_type"),
                    rs.getString("label_vi"),
                    rs.getBigDecimal("weight")
            );
            result.computeIfAbsent(placeId, k -> new ArrayList<>()).add(tag);
        });

        return result;
    }

    public UUID insertPlace(PlaceUpsertRequest request, UUID createdBy) {
        return insertPlace(request, createdBy, PlaceStatus.ACTIVE);
    }

    public UUID insertPlace(PlaceUpsertRequest request, UUID createdBy, PlaceStatus status) {
        PlaceStatus effectiveStatus = status != null ? status : PlaceStatus.ACTIVE;
        String sql = """
                INSERT INTO places (
                    name, category, location, address, district, open_hours_json,
                    avg_price_min, avg_price_max, entrance_fee, parking_fee,
                    google_maps_url, cover_image_key, status, created_by
                )
                VALUES (
                    :name, :category, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                    :address, :district, CAST(:openHoursJson AS jsonb),
                    :avgPriceMin, :avgPriceMax, :entranceFee, :parkingFee,
                    :googleMapsUrl, :coverImageKey, :status, :createdBy
                )
                RETURNING id
                """;

        MapSqlParameterSource params = buildUpsertParams(request)
                .addValue("status", effectiveStatus.name())
                .addValue("createdBy", createdBy);

        return jdbcTemplate.queryForObject(sql, params, UUID.class);
    }

    public List<PlaceRow> findByStatusOrderByCreatedAtDesc(String status) {
        String sql = """
                SELECT p.id,
                       p.name,
                       p.category,
                       ST_Y(p.location::geometry) AS latitude,
                       ST_X(p.location::geometry) AS longitude,
                       NULL::double precision AS distance_km,
                       p.address,
                       p.district,
                       p.open_hours_json::text AS open_hours_json,
                       p.avg_price_min,
                       p.avg_price_max,
                       p.entrance_fee,
                       p.parking_fee,
                       p.google_maps_url,
                       p.cover_image_key,
                       p.avg_rating,
                       p.review_count,
                       p.status
                FROM places p
                WHERE p.status = :status
                ORDER BY p.created_at DESC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("status", status),
                placeRowMapper()
        );
    }

    public int updateStatus(UUID id, String status) {
        return jdbcTemplate.update(
                "UPDATE places SET status = :status WHERE id = :id",
                new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("status", status)
        );
    }

    public int updateAggregatedPricing(
            UUID placeId,
            int entranceFee,
            int parkingFee,
            int avgPriceMin,
            int avgPriceMax
    ) {
        String sql = """
                UPDATE places
                SET entrance_fee = :entranceFee,
                    parking_fee = :parkingFee,
                    avg_price_min = :avgPriceMin,
                    avg_price_max = :avgPriceMax
                WHERE id = :placeId
                """;

        return jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("placeId", placeId)
                        .addValue("entranceFee", Math.max(0, entranceFee))
                        .addValue("parkingFee", Math.max(0, parkingFee))
                        .addValue("avgPriceMin", Math.max(0, avgPriceMin))
                        .addValue("avgPriceMax", Math.max(Math.max(0, avgPriceMin), avgPriceMax))
        );
    }

    public int updatePlace(UUID id, PlaceUpsertRequest request) {
        String sql = """
                UPDATE places
                SET name = :name,
                    category = :category,
                    location = ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                    address = :address,
                    district = :district,
                    open_hours_json = CAST(:openHoursJson AS jsonb),
                    avg_price_min = :avgPriceMin,
                    avg_price_max = :avgPriceMax,
                    entrance_fee = :entranceFee,
                    parking_fee = :parkingFee,
                    google_maps_url = :googleMapsUrl,
                    cover_image_key = :coverImageKey
                WHERE id = :id
                """;

        MapSqlParameterSource params = buildUpsertParams(request)
                .addValue("id", id);

        return jdbcTemplate.update(sql, params);
    }

    public void replacePlaceTags(UUID placeId, List<String> tagCodes) {
        jdbcTemplate.update(
                "DELETE FROM place_tags WHERE place_id = :placeId",
                new MapSqlParameterSource("placeId", placeId)
        );

        if (tagCodes == null || tagCodes.isEmpty()) {
            return;
        }

        List<String> normalized = tagCodes.stream()
                .filter(code -> code != null && !code.isBlank())
                .map(String::trim)
                .distinct()
                .toList();

        if (normalized.isEmpty()) {
            return;
        }

        String insertSql = """
                INSERT INTO place_tags (place_id, tag_id, weight)
                SELECT :placeId, ct.id, 1.00
                FROM context_tags ct
                WHERE ct.code IN (:tagCodes)
                ON CONFLICT (place_id, tag_id) DO NOTHING
                """;

        jdbcTemplate.update(
                insertSql,
                new MapSqlParameterSource()
                        .addValue("placeId", placeId)
                        .addValue("tagCodes", normalized)
        );
    }

    public int archivePlace(UUID id) {
        return jdbcTemplate.update(
                "UPDATE places SET status = 'ARCHIVED' WHERE id = :id",
                new MapSqlParameterSource("id", id)
        );
    }

    private MapSqlParameterSource buildUpsertParams(PlaceUpsertRequest request) {
        return new MapSqlParameterSource()
                .addValue("name", request.name().trim())
                .addValue("category", request.category().name())
                .addValue("lat", request.latitude())
                .addValue("lng", request.longitude())
                .addValue("address", request.address().trim())
                .addValue("district", trimToNull(request.district()))
                .addValue("openHoursJson", serializeOpenHours(request.openHoursJson()))
                .addValue("avgPriceMin", request.avgPriceMin())
                .addValue("avgPriceMax", request.avgPriceMax())
                .addValue("entranceFee", request.entranceFee() != null ? request.entranceFee() : 0)
                .addValue("parkingFee", request.parkingFee() != null ? request.parkingFee() : 0)
                .addValue("googleMapsUrl", trimToNull(request.googleMapsUrl()))
                .addValue("coverImageKey", trimToNull(request.coverImageKey()));
    }

    private String serializeOpenHours(Map<String, Object> openHoursJson) {
        try {
            return objectMapper.writeValueAsString(openHoursJson != null ? openHoursJson : Collections.emptyMap());
        } catch (Exception ex) {
            throw new IllegalArgumentException("Không thể chuyển đổi openHoursJson sang JSON", ex);
        }
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public int countActiveNearby(double latitude, double longitude, double radiusMeters) {
        String sql = """
                SELECT COUNT(*)
                FROM places p
                WHERE p.status = 'ACTIVE'
                  AND (p.external_source IS NOT NULL OR p.created_by IS NOT NULL)
                  AND ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, :radiusMeters)
                """;
        Integer count = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource()
                        .addValue("lat", latitude)
                        .addValue("lng", longitude)
                        .addValue("radiusMeters", radiusMeters),
                Integer.class
        );
        return count != null ? count : 0;
    }

    public boolean isSyncCellFresh(String gridKey, int ttlHours) {
        String sql = """
                SELECT COUNT(*)
                FROM geo_sync_cells
                WHERE grid_key = :gridKey
                  AND synced_at >= NOW() - (:ttlHours * INTERVAL '1 hour')
                """;
        Integer count = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource()
                        .addValue("gridKey", gridKey)
                        .addValue("ttlHours", ttlHours),
                Integer.class
        );
        return count != null && count > 0;
    }

    public boolean isSyncCellFreshByProvider(String gridKey, String provider, int ttlHours) {
        String sql = """
                SELECT COUNT(*)
                FROM geo_sync_cells
                WHERE grid_key = :gridKey
                  AND provider = :provider
                  AND synced_at >= NOW() - (:ttlHours * INTERVAL '1 hour')
                """;
        Integer count = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource()
                        .addValue("gridKey", gridKey)
                        .addValue("provider", provider)
                        .addValue("ttlHours", ttlHours),
                Integer.class
        );
        return count != null && count > 0;
    }

    public void markSyncCell(String gridKey, String provider, int placesSynced) {
        String sql = """
                INSERT INTO geo_sync_cells (grid_key, provider, places_synced, synced_at)
                VALUES (:gridKey, :provider, :placesSynced, NOW())
                ON CONFLICT (grid_key) DO UPDATE
                SET provider = EXCLUDED.provider,
                    places_synced = EXCLUDED.places_synced,
                    synced_at = NOW()
                """;
        jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("gridKey", gridKey)
                        .addValue("provider", provider)
                        .addValue("placesSynced", placesSynced)
        );
    }

    public boolean upsertExternalPlace(ExternalPlaceCandidate candidate) {
        return upsertExternalPlaceReturningId(candidate).isPresent();
    }

    public Optional<UUID> upsertExternalPlaceReturningId(ExternalPlaceCandidate candidate) {
        // Check if a curated/OSM place with the same name already exists within 40 meters
        String dedupeSql = """
                SELECT p.id
                FROM places p
                WHERE LOWER(p.name) = LOWER(:name)
                  AND ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, 40)
                  AND (p.external_source IS NULL OR p.external_place_id <> :externalPlaceId)
                LIMIT 1
                """;
        List<UUID> existingIds = jdbcTemplate.query(
                dedupeSql,
                new MapSqlParameterSource()
                        .addValue("name", candidate.name())
                        .addValue("lat", candidate.latitude())
                        .addValue("lng", candidate.longitude())
                        .addValue("externalPlaceId", candidate.externalPlaceId()),
                (rs, rowNum) -> rs.getObject("id", UUID.class)
        );
        if (!existingIds.isEmpty()) {
            UUID existingId = existingIds.get(0);
            // Upgrade existing place with real Google Maps photo & link if available (preserve /api/media/)
            boolean isRealGooglePhoto = SerperMapsProvider.isRealVenuePhoto(candidate.coverImageKey());
            if (("GOOGLE_PLACES".equals(candidate.externalSource()) || "SERPER_MAPS".equals(candidate.externalSource()))
                    && isRealGooglePhoto) {
                String upgradeSql = """
                        UPDATE places
                        SET cover_image_key = CASE
                                WHEN cover_image_key LIKE '/api/media/%' THEN cover_image_key
                                ELSE :coverImageKey
                            END,
                            google_maps_url = COALESCE(:googleMapsUrl, google_maps_url),
                            avg_rating = :avgRating,
                            review_count = GREATEST(review_count, :reviewCount),
                            last_synced_at = NOW(),
                            updated_at = NOW()
                        WHERE id = :id
                        """;
                jdbcTemplate.update(
                        upgradeSql,
                        new MapSqlParameterSource()
                                .addValue("id", existingId)
                                .addValue("coverImageKey", candidate.coverImageKey())
                                .addValue("googleMapsUrl", trimToNull(candidate.googleMapsUrl()))
                                .addValue("avgRating", candidate.avgRating())
                                .addValue("reviewCount", candidate.reviewCount())
                );
            }
            return Optional.of(existingId);
        }

        String defaultOpenHours = "{\"default\":{\"open\":\"07:00\",\"close\":\"22:30\"}}";
        String sql = """
                INSERT INTO places (
                    id, name, category, location, address, district, province,
                    open_hours_json, avg_price_min, avg_price_max, entrance_fee, parking_fee,
                    google_maps_url, cover_image_key, avg_rating, review_count, status,
                    external_source, external_place_id, last_synced_at, created_at, updated_at
                )
                VALUES (
                    :id, :name, :category, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                    :address, :district, :province,
                    CAST(:openHoursJson AS jsonb), :avgPriceMin, :avgPriceMax, :entranceFee, :parkingFee,
                    :googleMapsUrl, :coverImageKey, :avgRating, :reviewCount, 'ACTIVE',
                    :externalSource, :externalPlaceId, NOW(), NOW(), NOW()
                )
                ON CONFLICT (external_source, external_place_id)
                WHERE external_source IS NOT NULL AND external_place_id IS NOT NULL
                DO UPDATE SET
                    name = EXCLUDED.name,
                    address = EXCLUDED.address,
                    district = COALESCE(EXCLUDED.district, places.district),
                    province = COALESCE(EXCLUDED.province, places.province),
                    google_maps_url = COALESCE(EXCLUDED.google_maps_url, places.google_maps_url),
                    cover_image_key = CASE
                        WHEN places.cover_image_key LIKE '/api/media/%' THEN places.cover_image_key
                        WHEN EXCLUDED.cover_image_key IS NOT NULL
                          AND LOWER(EXCLUDED.cover_image_key) NOT LIKE '%images.unsplash.com%' THEN EXCLUDED.cover_image_key
                        ELSE COALESCE(places.cover_image_key, EXCLUDED.cover_image_key)
                    END,
                    avg_rating = EXCLUDED.avg_rating,
                    review_count = EXCLUDED.review_count,
                    last_synced_at = NOW(),
                    updated_at = NOW()
                RETURNING id
                """;

        List<UUID> savedIds = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("id", UUID.randomUUID())
                        .addValue("name", candidate.name())
                        .addValue("category", candidate.category().name())
                        .addValue("lat", candidate.latitude())
                        .addValue("lng", candidate.longitude())
                        .addValue("address", candidate.address())
                        .addValue("district", trimToNull(candidate.district()))
                        .addValue("province", trimToNull(candidate.province()))
                        .addValue("openHoursJson", defaultOpenHours)
                        .addValue("avgPriceMin", candidate.avgPriceMin())
                        .addValue("avgPriceMax", candidate.avgPriceMax())
                        .addValue("entranceFee", candidate.entranceFee())
                        .addValue("parkingFee", candidate.parkingFee())
                        .addValue("googleMapsUrl", trimToNull(candidate.googleMapsUrl()))
                        .addValue("coverImageKey", trimToNull(candidate.coverImageKey()))
                        .addValue("avgRating", candidate.avgRating())
                        .addValue("reviewCount", candidate.reviewCount())
                        .addValue("externalSource", candidate.externalSource())
                        .addValue("externalPlaceId", candidate.externalPlaceId()),
                (rs, rowNum) -> rs.getObject("id", UUID.class)
        );
        if (!savedIds.isEmpty()) {
            UUID savedId = savedIds.get(0);
            seedDefaultContextTagsIfMissing(savedId, candidate.name(), candidate.category());
            return Optional.of(savedId);
        }
        return Optional.empty();
    }

    private void seedDefaultContextTagsIfMissing(UUID placeId, String name, PlaceCategory category) {
        if (placeId == null || category == null) {
            return;
        }
        Integer existingCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM place_tags WHERE place_id = :placeId",
                new MapSqlParameterSource("placeId", placeId),
                Integer.class
        );
        if (existingCount != null && existingCount > 0) {
            return;
        }

        String lower = name != null ? name.toLowerCase(java.util.Locale.ROOT) : "";
        Map<String, Double> tagWeights = new LinkedHashMap<>();

        switch (category) {
            case DRINK -> {
                tagWeights.put("rainy", 0.88);
                tagWeights.put("cool", 0.88);
                tagWeights.put("hot", 0.85);
                tagWeights.put("cold", 0.82);
                tagWeights.put("chill", 0.90);
                tagWeights.put("dating", 0.84);
                tagWeights.put("deadline", 0.82);
                tagWeights.put("indoor", 0.90);
                tagWeights.put("wifi_plug", 0.84);
                tagWeights.put("afternoon", 0.90);
                tagWeights.put("evening", 0.86);
                if (lower.contains("rooftop") || lower.contains("bar") || lower.contains("pub") || lower.contains("lounge")) {
                    tagWeights.put("rooftop", 0.88);
                    tagWeights.put("hangout", 0.88);
                    tagWeights.put("late_night", 0.86);
                }
            }
            case SCENIC -> {
                tagWeights.put("sunny", 0.90);
                tagWeights.put("cool", 0.92);
                tagWeights.put("healing", 0.88);
                tagWeights.put("chill", 0.88);
                tagWeights.put("dating", 0.86);
                tagWeights.put("outdoor", 0.90);
                tagWeights.put("morning", 0.86);
                tagWeights.put("afternoon", 0.90);
            }
            case FOOD -> {
                boolean warmDish = lower.contains("lẩu") || lower.contains("nướng")
                        || lower.contains("phở") || lower.contains("bún") || lower.contains("cháo");
                if (warmDish) {
                    tagWeights.put("cold", 0.90);
                    tagWeights.put("rainy", 0.86);
                    tagWeights.put("cool", 0.85);
                    tagWeights.put("comfort", 0.86);
                    tagWeights.put("hangout", 0.88);
                } else {
                    tagWeights.put("cool", 0.85);
                    tagWeights.put("sunny", 0.82);
                    tagWeights.put("rainy", 0.80);
                    tagWeights.put("cold", 0.80);
                    tagWeights.put("energize", 0.85);
                    tagWeights.put("hangout", 0.85);
                }
                tagWeights.put("indoor", 0.85);
                tagWeights.put("lunch", 0.88);
                tagWeights.put("evening", 0.88);
            }
        }

        String insertSql = """
                INSERT INTO place_tags (place_id, tag_id, weight)
                SELECT :placeId, ct.id, :weight
                FROM context_tags ct
                WHERE ct.code = :code
                ON CONFLICT (place_id, tag_id) DO NOTHING
                """;
        for (Map.Entry<String, Double> entry : tagWeights.entrySet()) {
            jdbcTemplate.update(
                    insertSql,
                    new MapSqlParameterSource()
                            .addValue("placeId", placeId)
                            .addValue("code", entry.getKey())
                            .addValue("weight", BigDecimal.valueOf(entry.getValue()))
            );
        }
    }

    public List<PlaceRow> findActivePlacesWithStockOrMissingImages(int limit) {
        String sql = """
                SELECT p.id,
                       p.name,
                       p.category,
                       ST_Y(p.location::geometry) AS latitude,
                       ST_X(p.location::geometry) AS longitude,
                       NULL::double precision AS distance_km,
                       p.address,
                       p.district,
                       p.open_hours_json::text AS open_hours_json,
                       p.avg_price_min,
                       p.avg_price_max,
                       p.entrance_fee,
                       p.parking_fee,
                       p.google_maps_url,
                       p.cover_image_key,
                       p.avg_rating,
                       p.review_count,
                       p.status
                FROM places p
                WHERE p.status = 'ACTIVE'
                  AND (p.external_source IS NOT NULL OR p.created_by IS NOT NULL)
                  AND (p.cover_image_key IS NULL
                       OR TRIM(p.cover_image_key) = ''
                       OR LOWER(p.cover_image_key) LIKE '%images.unsplash.com%')
                  AND (p.last_synced_at IS NULL OR p.last_synced_at < NOW() - INTERVAL '24 hours')
                ORDER BY p.last_synced_at ASC NULLS FIRST, p.created_at ASC, p.id ASC
                LIMIT :limit
                """;
        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("limit", Math.max(1, Math.min(limit, 50))),
                placeRowMapper()
        );
    }

    public void markImageSyncAttempted(UUID placeId) {
        jdbcTemplate.update(
                "UPDATE places SET last_synced_at = NOW(), updated_at = NOW() WHERE id = :id",
                new MapSqlParameterSource("id", placeId)
        );
    }

    public int countActivePlacesWithStockOrMissingImages() {
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM places p
                WHERE p.status = 'ACTIVE'
                  AND (p.external_source IS NOT NULL OR p.created_by IS NOT NULL)
                  AND (p.cover_image_key IS NULL
                       OR TRIM(p.cover_image_key) = ''
                       OR LOWER(p.cover_image_key) LIKE '%images.unsplash.com%')
                """,
                new MapSqlParameterSource(),
                Integer.class
        );
        return count != null ? count : 0;
    }

    public void updateRealImageAndMapsUrl(UUID placeId, String coverImageKey, String googleMapsUrl) {
        String sql = """
                UPDATE places
                SET cover_image_key = :coverImageKey,
                    google_maps_url = COALESCE(:googleMapsUrl, google_maps_url),
                    last_synced_at = NOW(),
                    updated_at = NOW()
                WHERE id = :id
                """;
        jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("id", placeId)
                        .addValue("coverImageKey", coverImageKey)
                        .addValue("googleMapsUrl", trimToNull(googleMapsUrl))
        );
    }

    public List<PlaceRow> findActiveByIdsWithCoordinates(List<UUID> ids, Double latitude, Double longitude) {
        if (ids == null || ids.isEmpty()) {
            return Collections.emptyList();
        }
        boolean hasCoords = latitude != null && longitude != null;
        String distanceSelect = hasCoords
                ? "ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000.0 AS distance_km"
                : "NULL::double precision AS distance_km";

        String sql = """
                SELECT p.id,
                       p.name,
                       p.category,
                       ST_Y(p.location::geometry) AS latitude,
                       ST_X(p.location::geometry) AS longitude,
                       %s,
                       p.address,
                       p.district,
                       p.open_hours_json::text AS open_hours_json,
                       p.avg_price_min,
                       p.avg_price_max,
                       p.entrance_fee,
                       p.parking_fee,
                       p.google_maps_url,
                       p.cover_image_key,
                       p.avg_rating,
                       p.review_count,
                       p.status
                FROM places p
                WHERE p.status = 'ACTIVE'
                  AND p.id IN (:ids)
                """.formatted(distanceSelect);

        MapSqlParameterSource params = new MapSqlParameterSource("ids", ids);
        if (hasCoords) {
            params.addValue("lat", latitude);
            params.addValue("lng", longitude);
        }

        List<PlaceRow> rows = jdbcTemplate.query(sql, params, placeRowMapper());
        Map<UUID, PlaceRow> byId = new LinkedHashMap<>();
        for (PlaceRow row : rows) {
            byId.put(row.id(), row);
        }
        List<PlaceRow> ordered = new ArrayList<>();
        for (UUID id : ids) {
            PlaceRow row = byId.get(id);
            if (row != null) {
                ordered.add(row);
            }
        }
        return ordered;
    }

    public List<PlaceRow> searchActiveByKeyword(String keyword, Double latitude, Double longitude, int limit) {
        String normalized = normalizeVietnameseSearchText(keyword);
        if (normalized.isEmpty()) {
            return Collections.emptyList();
        }
        String[] rawTokens = normalized.split("\\s+");
        List<String> tokens = new ArrayList<>();
        for (String tok : rawTokens) {
            if (!tok.isBlank() && !tokens.contains(tok)) {
                tokens.add(tok);
                if (tokens.size() >= 5) {
                    break;
                }
            }
        }
        if (tokens.isEmpty()) {
            return Collections.emptyList();
        }

        boolean hasCoords = latitude != null && longitude != null;
        String distanceSelect = hasCoords
                ? "ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000.0 AS distance_km"
                : "NULL::double precision AS distance_km";
        String unaccentName = "TRANSLATE(LOWER(p.name), '" + VI_ACCENTED + "', '" + VI_PLAIN + "')";
        String unaccentFull = "TRANSLATE(LOWER(p.name || ' ' || p.address || ' ' || COALESCE(p.district, '') || ' ' || COALESCE(p.province, '')), '"
                + VI_ACCENTED + "', '" + VI_PLAIN + "')";
        String orderBy = hasCoords
                ? "CASE WHEN (ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000.0) <= 30.0 THEN 0 ELSE 1 END, "
                + "CASE WHEN " + unaccentName + " LIKE :prefixPattern ESCAPE '!' THEN 0 ELSE 1 END, "
                + "distance_km ASC NULLS LAST, p.avg_rating DESC"
                : "CASE WHEN " + unaccentName + " LIKE :prefixPattern ESCAPE '!' THEN 0 ELSE 1 END, p.avg_rating DESC";

        StringBuilder tokenClauses = new StringBuilder();
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("prefixPattern", escapeLike(normalized) + "%")
                .addValue("limit", limit);

        for (int i = 0; i < tokens.size(); i++) {
            String paramName = "tok" + i;
            tokenClauses.append(" AND ").append(unaccentFull).append(" LIKE :").append(paramName).append(" ESCAPE '!'");
            params.addValue(paramName, "%" + escapeLike(tokens.get(i)) + "%");
        }
        if (hasCoords) {
            params.addValue("lat", latitude);
            params.addValue("lng", longitude);
        }

        String sql = """
                SELECT p.id,
                       p.name,
                       p.category,
                       ST_Y(p.location::geometry) AS latitude,
                       ST_X(p.location::geometry) AS longitude,
                       %s,
                       p.address,
                       p.district,
                       p.open_hours_json::text AS open_hours_json,
                       p.avg_price_min,
                       p.avg_price_max,
                       p.entrance_fee,
                       p.parking_fee,
                       p.google_maps_url,
                       p.cover_image_key,
                       p.avg_rating,
                       p.review_count,
                       p.status
                FROM places p
                WHERE p.status = 'ACTIVE'
                  AND (p.external_source IS NOT NULL OR p.created_by IS NOT NULL)
                  %s
                ORDER BY %s
                LIMIT :limit
                """.formatted(distanceSelect, tokenClauses.toString(), orderBy);

        return jdbcTemplate.query(sql, params, placeRowMapper());
    }

    private static String normalizeVietnameseSearchText(String input) {
        if (input == null) {
            return "";
        }
        String nfc = java.text.Normalizer.normalize(input.trim(), java.text.Normalizer.Form.NFC);
        String lower = nfc.toLowerCase(java.util.Locale.ROOT);
        StringBuilder out = new StringBuilder(lower.length());
        for (int i = 0; i < lower.length(); i++) {
            char ch = lower.charAt(i);
            int idx = VI_ACCENTED.indexOf(ch);
            out.append(idx >= 0 ? VI_PLAIN.charAt(idx) : ch);
        }
        return out.toString().trim();
    }

    private static String escapeLike(String raw) {
        return raw.replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }

    private RowMapper<PlaceRow> placeRowMapper() {
        return (rs, rowNum) -> mapPlaceRow(rs);
    }

    private PlaceRow mapPlaceRow(ResultSet rs) throws SQLException {
        Double distanceKm = rs.getObject("distance_km") != null ? rs.getDouble("distance_km") : null;
        BigDecimal avgRating = rs.getBigDecimal("avg_rating");
        return new PlaceRow(
                rs.getObject("id", UUID.class),
                rs.getString("name"),
                rs.getString("category"),
                rs.getDouble("latitude"),
                rs.getDouble("longitude"),
                distanceKm,
                rs.getString("address"),
                rs.getString("district"),
                parseOpenHours(rs.getString("open_hours_json")),
                rs.getInt("avg_price_min"),
                rs.getInt("avg_price_max"),
                rs.getInt("entrance_fee"),
                rs.getInt("parking_fee"),
                rs.getString("google_maps_url"),
                rs.getString("cover_image_key"),
                avgRating != null ? avgRating : BigDecimal.ZERO.setScale(2),
                rs.getInt("review_count"),
                rs.getString("status")
        );
    }

    private Map<String, Object> parseOpenHours(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyMap();
        }
        try {
            return objectMapper.readValue(json, MAP_TYPE);
        } catch (Exception ex) {
            log.warn("Failed to parse open_hours_json: {}", ex.getMessage());
            return Collections.emptyMap();
        }
    }
}
