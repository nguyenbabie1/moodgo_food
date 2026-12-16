package com.moodgo.dayplan.dto;

import com.moodgo.dayplan.entity.DayPlanTimeSlot;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record DayPlanSwapPreviewRequest(
        @NotNull(message = "Vĩ độ điểm neo không được để trống")
        @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        Double anchorLat,

        @NotNull(message = "Kinh độ điểm neo không được để trống")
        @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        Double anchorLng,

        @NotNull(message = "Khung giờ không được để trống")
        DayPlanTimeSlot timeSlot,

        @NotNull(message = "Hạn mức ngân sách không được để trống")
        @Min(value = 0, message = "Hạn mức ngân sách phải >= 0")
        Integer budgetCap,

        @Size(max = 50, message = "Tâm trạng tối đa 50 ký tự")
        String mood,

        @DecimalMin(value = "1.0", message = "Bán kính tối thiểu là 1 km")
        @DecimalMax(value = "20.0", message = "Bán kính tối đa là 20 km")
        Double radiusKm,

        @Size(max = 50, message = "Danh sách loại trừ tối đa 50 địa điểm")
        List<UUID> excludePlaceIds
) {

    public double resolvedRadiusKm() {
        return radiusKm != null ? radiusKm : DayPlanGenerateRequest.DEFAULT_RADIUS_KM;
    }

    public String normalizedMood() {
        return DayPlanGenerateRequest.normalizeMoodAlias(mood);
    }
}
