package com.moodgo.places.repository;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

public record PlaceRow(
        UUID id,
        String name,
        String category,
        double latitude,
        double longitude,
        Double distanceKm,
        String address,
        String district,
        Map<String, Object> openHoursJson,
        int avgPriceMin,
        int avgPriceMax,
        int entranceFee,
        int parkingFee,
        String googleMapsUrl,
        String coverImageKey,
        BigDecimal avgRating,
        int reviewCount,
        String status
) {
}
