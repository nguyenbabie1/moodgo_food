package com.moodgo.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Họ tên không được để trống")
        @Size(min = 2, max = 120, message = "Họ tên phải từ 2 đến 120 ký tự")
        String fullName,

        @Size(max = 240, message = "Giới thiệu bản thân không được vượt quá 240 ký tự")
        String bio,

        @Size(max = 500, message = "Đường dẫn ảnh đại diện không được vượt quá 500 ký tự")
        String avatarUrl
) {
}
