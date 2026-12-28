package com.moodgo.review.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "place_reviews")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlaceReview {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "place_id", nullable = false)
    private UUID placeId;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "rating", nullable = false)
    private Short rating;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "criteria_json", nullable = false, columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> criteriaJson = new HashMap<>();

    @Column(name = "comment", columnDefinition = "text")
    private String comment;

    @Column(name = "actual_spent")
    private Integer actualSpent;

    @Column(name = "receipt_image_key", columnDefinition = "text")
    private String receiptImageKey;

    @Column(name = "receipt_sha256", length = 64)
    private String receiptSha256;

    @Column(name = "is_verified_visit", nullable = false)
    @Builder.Default
    private Boolean isVerifiedVisit = Boolean.FALSE;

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
        if (this.criteriaJson == null) {
            this.criteriaJson = new HashMap<>();
        }
        if (this.isVerifiedVisit == null) {
            this.isVerifiedVisit = Boolean.FALSE;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
