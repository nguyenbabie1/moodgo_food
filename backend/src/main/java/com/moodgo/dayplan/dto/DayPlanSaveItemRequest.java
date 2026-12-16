package com.moodgo.dayplan.dto;

import com.moodgo.dayplan.entity.DayPlanTimeSlot;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record DayPlanSaveItemRequest(
        @NotNull(message = "ID địa điểm không được để trống")
        UUID placeId,

        @NotNull(message = "Thứ tự điểm dừng không được để trống")
        @Min(value = 1, message = "Thứ tự điểm dừng phải từ 1 đến 4")
        @Max(value = 4, message = "Thứ tự điểm dừng phải từ 1 đến 4")
        Integer slotOrder,

        @NotNull(message = "Khung giờ không được để trống")
        DayPlanTimeSlot timeSlot,

        @Min(value = 0, message = "Chi phí ước tính phải >= 0")
        @Max(value = 50_000_000, message = "Chi phí ước tính tối đa là 50.000.000đ")
        Integer estimatedCost
) {
}
