package com.moodgo.dayplan.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record DayPlanSwapItemRequest(
        @DecimalMin(value = "1.0", message = "Bán kính tối thiểu là 1 km")
        @DecimalMax(value = "20.0", message = "Bán kính tối đa là 20 km")
        Double radiusKm,

        @Size(max = 50, message = "Danh sách loại trừ tối đa 50 địa điểm")
        List<UUID> excludePlaceIds
) {

    public double resolvedRadiusKm() {
        return radiusKm != null ? radiusKm : DayPlanGenerateRequest.DEFAULT_RADIUS_KM;
    }
}
