package com.moodgo.dayplan.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DayPlanResponse(
        UUID id,
        String title,
        int totalBudget,
        int estimatedTotal,
        int remainingBudget,
        boolean overBudget,
        int overBudgetAmount,
        double totalDistanceKm,
        String weatherContext,
        String mood,
        String shareSlug,
        String authorDisplayName,
        Instant createdAt,
        Instant updatedAt,
        List<DayPlanItemResponse> items
) {
}
