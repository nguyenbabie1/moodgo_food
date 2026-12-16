package com.moodgo.dayplan.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

import java.util.UUID;

@Entity
@Table(name = "day_plan_items")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DayPlanItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "place_id", nullable = false)
    private UUID placeId;

    @Column(name = "slot_order", nullable = false)
    private Short slotOrder;

    @Enumerated(EnumType.STRING)
    @Column(name = "time_slot", nullable = false, length = 20)
    private DayPlanTimeSlot timeSlot;

    @Column(name = "estimated_cost", nullable = false)
    @Builder.Default
    private Integer estimatedCost = 0;

    @PrePersist
    protected void onCreate() {
        if (this.estimatedCost == null) {
            this.estimatedCost = 0;
        }
    }
}
