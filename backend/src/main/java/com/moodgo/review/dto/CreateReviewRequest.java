package com.moodgo.review.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateReviewRequest(
        @NotNull(message = "Vui lòng chọn số sao đánh giá")
        @Min(value = 1, message = "Số sao tối thiểu là 1")
        @Max(value = 5, message = "Số sao tối đa là 5")
        Integer rating,

        @Size(max = 1000, message = "Nội dung đánh giá không vượt quá 1000 ký tự")
        String comment,

        @Min(value = 0, message = "Chi phí thực tế phải >= 0")
        @Max(value = 50000000, message = "Chi phí thực tế không hợp lệ")
        Integer actualSpent,

        @Size(max = 500, message = "Đường dẫn ảnh không vượt quá 500 ký tự")
        String receiptImageKey
) {
}
