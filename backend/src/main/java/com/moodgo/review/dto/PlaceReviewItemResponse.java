package com.moodgo.review.dto;

import java.time.Instant;
import java.util.UUID;

public record PlaceReviewItemResponse(
        UUID id,
        UUID placeId,
        UUID userId,
        String authorName,
        String authorAvatarUrl,
        int rating,
        String comment,
        Integer actualSpent,
        String receiptImageKey,
        boolean verifiedVisit,
        Instant createdAt,
        Instant updatedAt,
        boolean canDelete
) {
}
