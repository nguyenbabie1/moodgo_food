package com.moodgo.places.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record PlaceSummaryResponse(
        UUID id,
        String name,
        String category,
        double latitude,
        double longitude,
        Double distanceKm,
        String address,
        String district,
        Map<String, Object> openHoursJson,
        boolean openNow,
        int avgPriceMin,
        int avgPriceMax,
        int entranceFee,
        int parkingFee,
        String googleMapsUrl,
        String coverImageKey,
        BigDecimal avgRating,
        int reviewCount,
        String status,
        List<PlaceTagDto> tags
) {
}
