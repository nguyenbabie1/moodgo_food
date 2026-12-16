package com.moodgo.dayplan.dto;

import java.util.List;

public record DayPlanDraftResponse(
        String title,
        int totalBudget,
        int estimatedTotal,
        int remainingBudget,
        boolean overBudget,
        int overBudgetAmount,
        double totalDistanceKm,
        String weatherContext,
        String mood,
        double radiusKm,
        List<DayPlanItemResponse> items
) {
}
