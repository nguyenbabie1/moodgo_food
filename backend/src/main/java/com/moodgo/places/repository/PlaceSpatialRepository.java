package com.moodgo.places.repository;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.dto.PlaceUpsertRequest;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.entity.PlaceStatus;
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
                 ORDER BY ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) ASC,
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
