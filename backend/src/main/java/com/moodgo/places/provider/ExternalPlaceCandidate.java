package com.moodgo.places.provider;

import com.moodgo.places.entity.PlaceCategory;

import java.math.BigDecimal;

public record ExternalPlaceCandidate(
        String externalSource,
        String externalPlaceId,
        String name,
        PlaceCategory category,
        double latitude,
        double longitude,
        String address,
        String district,
        String province,
        int avgPriceMin,
        int avgPriceMax,
        int entranceFee,
        int parkingFee,
        String googleMapsUrl,
        String coverImageKey,
        BigDecimal avgRating,
        int reviewCount
) {
}
