package com.moodgo.weather.dto;

import java.time.Instant;

public record WeatherResponse(
        double latitude,
        double longitude,
        String gridKey,
        double temperatureC,
        int humidityPercent,
        int weatherCode,
        String condition,
        String conditionLabelVi,
        String weatherBucket,
        String theme,
        String timeSlot,
        String timeSlotLabelVi,
        String suggestionHint,
        boolean cacheHit,
        boolean fallback,
        Instant fetchedAt
) {
}
