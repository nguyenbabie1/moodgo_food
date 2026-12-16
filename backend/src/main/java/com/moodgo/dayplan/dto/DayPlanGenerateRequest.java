package com.moodgo.dayplan.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Locale;

public record DayPlanGenerateRequest(
        @NotNull(message = "Vĩ độ không được để trống")
        @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        Double lat,

        @NotNull(message = "Kinh độ không được để trống")
        @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        Double lng,

        @NotNull(message = "Tổng ngân sách không được để trống")
        @Min(value = 50_000, message = "Tổng ngân sách tối thiểu là 50.000đ")
        @Max(value = 50_000_000, message = "Tổng ngân sách tối đa là 50.000.000đ")
        Integer totalBudget,

        @Size(max = 50, message = "Tâm trạng tối đa 50 ký tự")
        String mood,

        @Min(value = 3, message = "Số điểm dừng phải là 3 hoặc 4")
        @Max(value = 4, message = "Số điểm dừng phải là 3 hoặc 4")
        Integer stopsCount,

        @DecimalMin(value = "1.0", message = "Bán kính tối thiểu là 1 km")
        @DecimalMax(value = "20.0", message = "Bán kính tối đa là 20 km")
        Double radiusKm
) {

    public static final int DEFAULT_STOPS_COUNT = 4;
    public static final double DEFAULT_RADIUS_KM = 5.0;

    public int resolvedStopsCount() {
        return stopsCount != null ? stopsCount : DEFAULT_STOPS_COUNT;
    }

    public double resolvedRadiusKm() {
        return radiusKm != null ? radiusKm : DEFAULT_RADIUS_KM;
    }

    public String normalizedMood() {
        return normalizeMoodAlias(mood);
    }

    public static String normalizeMoodAlias(String rawMood) {
        if (rawMood == null || rawMood.isBlank()) {
            return null;
        }
        return switch (rawMood.trim().toLowerCase(Locale.ROOT)) {
            case "relax" -> "chill";
            case "energetic" -> "energize";
            case "date" -> "dating";
            case "group" -> "hangout";
            case "focus" -> "deadline";
            case "casual" -> "comfort";
            default -> rawMood.trim().toLowerCase(Locale.ROOT);
        };
    }
}
