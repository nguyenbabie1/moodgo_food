package com.moodgo.recommendation.dto;

public record FallbackSuggestionDto(
        String label,
        String keyword,
        String googleMapsSearchUrl
) {
}
