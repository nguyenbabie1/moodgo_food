package com.moodgo.pricing.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record PriceUpdateRequest(
        @NotNull(message = "Phí vào cửa không được để trống")
        @Min(value = 0, message = "Phí vào cửa phải >= 0")
        Integer entranceFee,

        @NotNull(message = "Phí gửi xe không được để trống")
        @Min(value = 0, message = "Phí gửi xe phải >= 0")
        Integer parkingFee,

        @NotNull(message = "Chi phí trung bình/người không được để trống")
        @Min(value = 1, message = "Chi phí trung bình/người phải lớn hơn 0")
        Integer avgSpendPerPerson,

        @Min(value = 0, message = "Phụ thu cuối tuần phải >= 0")
        Integer weekendSurcharge,

        String proofImageKey
) {
}
