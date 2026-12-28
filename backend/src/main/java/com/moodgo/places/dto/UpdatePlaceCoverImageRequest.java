package com.moodgo.places.dto;

import jakarta.validation.constraints.Size;

public record UpdatePlaceCoverImageRequest(
        @Size(max = 500, message = "Đường dẫn ảnh địa điểm không được vượt quá 500 ký tự")
        String coverImageKey
) {
}
