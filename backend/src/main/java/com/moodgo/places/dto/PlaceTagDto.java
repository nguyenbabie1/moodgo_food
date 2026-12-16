package com.moodgo.places.dto;

import java.math.BigDecimal;

public record PlaceTagDto(
        String code,
        String groupType,
        String labelVi,
        BigDecimal weight
) {
}
