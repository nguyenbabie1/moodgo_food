package com.moodgo.recommendation.dto;

public record ScoreBreakdownDto(
        double weather,
        double mood,
        double distance,
        double rating,
        double total
) {
}
