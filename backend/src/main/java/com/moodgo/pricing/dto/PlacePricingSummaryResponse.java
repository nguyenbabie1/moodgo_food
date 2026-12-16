package com.moodgo.pricing.dto;

import java.time.Instant;
import java.util.UUID;

public record PlacePricingSummaryResponse(
        UUID placeId,
        String tier,
        int entranceFee,
        int parkingFee,
        int avgSpendPerPerson,
        int weekendSurcharge,
        int estimatedTotal,
        int sampleCount,
        int confirmCount,
        Instant lastUpdatedAt,
        Long updatedDaysAgo,
        String latestProofImageUrl
) {
}
