package com.moodgo.dayplan.dto;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

public record DayPlanPlaceResponse(
        UUID id,
        String name,
        String category,
        String address,
        double lat,
        double lng,
        BigDecimal rating,
        String coverImageUrl,
        String googleMapsUrl,
        Map<String, Object> openingHours,
        DayPlanPlacePriceResponse price
) {
}
