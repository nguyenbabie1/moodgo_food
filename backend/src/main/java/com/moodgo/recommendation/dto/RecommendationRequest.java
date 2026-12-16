package com.moodgo.recommendation.dto;

import com.moodgo.places.entity.PlaceCategory;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

public record RecommendationRequest(
        @NotNull(message = "Vĩ độ không được để trống")
        @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        Double lat,

        @NotNull(message = "Kinh độ không được để trống")
        @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        Double lng,

        @Size(max = 50, message = "Tâm trạng tối đa 50 ký tự")
        String mood,

        @Min(value = 0, message = "Ngân sách tối đa phải >= 0")
        Integer maxBudget,

        @DecimalMin(value = "0.5", message = "Bán kính tối thiểu là 0.5 km")
        @DecimalMax(value = "25.0", message = "Bán kính tối đa là 25 km")
        Double radiusKm,

        PlaceCategory category,

        Boolean openNow,

        @Min(value = 1, message = "Số lượng gợi ý tối thiểu là 1")
        @Max(value = 20, message = "Số lượng gợi ý tối đa là 20")
        Integer limit,

        @Size(max = 50, message = "Danh sách loại trừ tối đa 50 địa điểm")
        List<UUID> excludePlaceIds
) {

    public static final double DEFAULT_RADIUS_KM = 3.0;
    public static final int DEFAULT_LIMIT = 5;

    public double resolvedRadiusKm() {
        return radiusKm != null ? radiusKm : DEFAULT_RADIUS_KM;
    }

    public boolean resolvedOpenNow() {
        return Boolean.TRUE.equals(openNow);
    }

    public int resolvedLimit() {
        return limit != null ? limit : DEFAULT_LIMIT;
    }

    public String normalizedMood() {
        if (mood == null || mood.isBlank()) {
            return null;
        }
        return switch (mood.trim().toLowerCase(Locale.ROOT)) {
            case "relax" -> "chill";
            case "date" -> "dating";
            case "casual" -> "comfort";
            default -> mood.trim().toLowerCase(Locale.ROOT);
        };
    }
}
