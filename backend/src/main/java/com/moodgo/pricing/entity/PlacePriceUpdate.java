package com.moodgo.pricing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "place_price_updates")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlacePriceUpdate {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "place_id", nullable = false)
    private UUID placeId;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "entrance_fee", nullable = false)
    @Builder.Default
    private Integer entranceFee = 0;

    @Column(name = "parking_fee", nullable = false)
    @Builder.Default
    private Integer parkingFee = 0;

    @Column(name = "avg_spend_per_person", nullable = false)
    private Integer avgSpendPerPerson;

    @Column(name = "weekend_surcharge", nullable = false)
    @Builder.Default
    private Integer weekendSurcharge = 0;

    @Column(name = "proof_image_key")
    private String proofImageKey;

    @Column(name = "confirm_count", nullable = false)
    @Builder.Default
    private Integer confirmCount = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.entranceFee == null) {
            this.entranceFee = 0;
        }
        if (this.parkingFee == null) {
            this.parkingFee = 0;
        }
        if (this.weekendSurcharge == null) {
            this.weekendSurcharge = 0;
        }
        if (this.confirmCount == null) {
            this.confirmCount = 0;
        }
    }
}
