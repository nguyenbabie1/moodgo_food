package com.moodgo.review.dto;

import com.moodgo.places.provider.GoogleReviewDto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record PlaceReviewsBundleResponse(
        UUID placeId,
        BigDecimal averageRating,
        int totalReviewCount,
        String googlePlaceId,
        String googleWriteReviewUrl,
        List<PlaceReviewItemResponse> moodgoReviews,
        List<GoogleReviewDto> googleReviews
) {
}
