package com.moodgo.places.dto;

import com.moodgo.places.entity.Place;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.entity.PlaceStatus;

import java.math.BigDecimal;
import java.util.UUID;

public record AdminPlaceImageItem(
        UUID id,
        String name,
        PlaceCategory category,
        String address,
        String district,
        String coverImageKey,
        PlaceStatus status,
        BigDecimal rating
) {
    public static AdminPlaceImageItem from(Place place) {
        return new AdminPlaceImageItem(
                place.getId(),
                place.getName(),
                place.getCategory(),
                place.getAddress(),
                place.getDistrict(),
                place.getCoverImageKey(),
                place.getStatus(),
                place.getAvgRating() != null ? place.getAvgRating() : BigDecimal.ZERO
        );
    }
}
