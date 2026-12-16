package com.moodgo.recommendation.dto;

import java.util.List;

public record GoogleMapsFallbackDto(
        String message,
        List<String> suggestedKeywords,
        List<FallbackSuggestionDto> suggestions
) {
}
