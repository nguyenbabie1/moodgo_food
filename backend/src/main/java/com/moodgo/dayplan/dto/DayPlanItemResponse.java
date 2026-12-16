package com.moodgo.dayplan.dto;

import com.moodgo.dayplan.entity.DayPlanTimeSlot;

import java.util.UUID;

public record DayPlanItemResponse(
        UUID id,
        int slotOrder,
        DayPlanTimeSlot timeSlot,
        String slotLabel,
        int budgetCap,
        int estimatedCost,
        String priceSource,
        double legDistanceKm,
        String reason,
        DayPlanPlaceResponse place
) {
}
