package com.moodgo.recommendation.dto;

import com.moodgo.weather.dto.WeatherResponse;

import java.util.List;

public record RecommendationResponse(
        WeatherResponse weather,
        int totalCandidates,
        List<RecommendedPlaceDto> items,
        GoogleMapsFallbackDto fallback
) {
}
