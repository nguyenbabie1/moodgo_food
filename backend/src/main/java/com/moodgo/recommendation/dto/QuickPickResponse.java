package com.moodgo.recommendation.dto;

import com.moodgo.weather.dto.WeatherResponse;

public record QuickPickResponse(
        WeatherResponse weather,
        RecommendedPlaceDto picked,
        int alternativesCount,
        GoogleMapsFallbackDto fallback
) {
}
