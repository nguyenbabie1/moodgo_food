package com.moodgo.places.provider;

public record GoogleReviewDto(
        String authorName,
        String authorAvatarUrl,
        String authorUri,
        int rating,
        String relativeTime,
        String text,
        String publishTime
) {
}
