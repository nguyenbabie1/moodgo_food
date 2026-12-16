package com.moodgo.dayplan.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record DayPlanSaveRequest(
        @NotBlank(message = "Tiêu đề lịch trình không được để trống")
        @Size(max = 160, message = "Tiêu đề lịch trình tối đa 160 ký tự")
        String title,

        @NotNull(message = "Tổng ngân sách không được để trống")
        @Min(value = 50_000, message = "Tổng ngân sách tối thiểu là 50.000đ")
        @Max(value = 50_000_000, message = "Tổng ngân sách tối đa là 50.000.000đ")
        Integer totalBudget,

        @Size(max = 50, message = "Bối cảnh thời tiết tối đa 50 ký tự")
        String weatherContext,

        @Size(max = 50, message = "Tâm trạng tối đa 50 ký tự")
        String mood,

        @NotEmpty(message = "Lịch trình phải có ít nhất 1 điểm dừng")
        @Size(min = 1, max = 4, message = "Lịch trình có từ 1 đến 4 điểm dừng")
        @Valid
        List<DayPlanSaveItemRequest> items
) {
}
