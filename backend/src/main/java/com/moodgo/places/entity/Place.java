package com.moodgo.places.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * JPA Entity matching table `places` in V1__init_schema.sql.
 * Note: The PostGIS `location GEOGRAPHY(Point, 4326)` column is managed via native PostGIS SQL
 * in {@link com.moodgo.places.repository.PlaceSpatialRepository} so Hibernate `ddl-auto: validate`
 * passes cleanly without requiring Hibernate Spatial.
 */
@Entity
@Table(name = "places")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Place {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 20)
    private PlaceCategory category;

    @Column(name = "address", nullable = false, columnDefinition = "text")
    private String address;

    @Column(name = "district", length = 100)
    private String district;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "open_hours_json", nullable = false, columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> openHoursJson = new HashMap<>();

    @Column(name = "avg_price_min", nullable = false)
    @Builder.Default
    private Integer avgPriceMin = 0;

    @Column(name = "avg_price_max", nullable = false)
    @Builder.Default
    private Integer avgPriceMax = 0;

    @Column(name = "entrance_fee", nullable = false)
    @Builder.Default
    private Integer entranceFee = 0;

    @Column(name = "parking_fee", nullable = false)
    @Builder.Default
    private Integer parkingFee = 0;

    @Column(name = "google_maps_url", columnDefinition = "text")
    private String googleMapsUrl;

    @Column(name = "cover_image_key", columnDefinition = "text")
    private String coverImageKey;

    @Column(name = "avg_rating", nullable = false, precision = 3, scale = 2)
    @Builder.Default
    private BigDecimal avgRating = BigDecimal.ZERO.setScale(2);

    @Column(name = "review_count", nullable = false)
    @Builder.Default
    private Integer reviewCount = 0;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private PlaceStatus status = PlaceStatus.ACTIVE;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "external_source", length = 30)
    private String externalSource;

    @Column(name = "external_place_id", length = 160)
    private String externalPlaceId;

    @Column(name = "province", length = 100)
    private String province;

    @Column(name = "last_synced_at")
    private Instant lastSyncedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
        if (this.status == null) {
            this.status = PlaceStatus.ACTIVE;
        }
        if (this.openHoursJson == null) {
            this.openHoursJson = new HashMap<>();
        }
        if (this.avgRating == null) {
            this.avgRating = BigDecimal.ZERO.setScale(2);
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
