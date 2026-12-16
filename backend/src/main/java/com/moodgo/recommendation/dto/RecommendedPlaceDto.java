package com.moodgo.recommendation.dto;

import com.moodgo.places.dto.PlaceSummaryResponse;

public record RecommendedPlaceDto(
        PlaceSummaryResponse place,
        double score,
        int matchPercent,
        String reason,
        ScoreBreakdownDto scoreBreakdown
) {
}
