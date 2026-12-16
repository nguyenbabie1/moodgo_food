package com.moodgo.places.dto;

import com.moodgo.places.entity.PlaceCategory;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public record PlaceUpsertRequest(
        @NotBlank(message = "Tên địa điểm không được để trống")
        @Size(max = 200, message = "Tên địa điểm không được vượt quá 200 ký tự")
        String name,

        @NotNull(message = "Danh mục địa điểm không được để trống")
        PlaceCategory category,

        @NotNull(message = "Vĩ độ không được để trống")
        @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
        Double latitude,

        @NotNull(message = "Kinh độ không được để trống")
        @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
        Double longitude,

        @NotBlank(message = "Địa chỉ không được để trống")
        @Size(max = 500, message = "Địa chỉ không được vượt quá 500 ký tự")
        String address,

        @Size(max = 100, message = "Quận/huyện không được vượt quá 100 ký tự")
        String district,

        Map<String, Object> openHoursJson,

        @NotNull(message = "Giá tối thiểu không được để trống")
        @Min(value = 0, message = "Giá tối thiểu phải >= 0")
        Integer avgPriceMin,

        @NotNull(message = "Giá tối đa không được để trống")
        @Min(value = 0, message = "Giá tối đa phải >= 0")
        Integer avgPriceMax,

        @Min(value = 0, message = "Phí vào cửa phải >= 0")
        Integer entranceFee,

        @Min(value = 0, message = "Phí gửi xe phải >= 0")
        Integer parkingFee,

        String googleMapsUrl,

        String coverImageKey,

        List<String> tagCodes
) {

    @AssertTrue(message = "Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu")
    public boolean isPriceRangeValid() {
        if (avgPriceMin == null || avgPriceMax == null) {
            return true;
        }
        return avgPriceMax >= avgPriceMin;
    }

    @AssertTrue(message = "Google Maps URL phải bắt đầu bằng https://")
    public boolean isGoogleMapsUrlValid() {
        if (googleMapsUrl == null || googleMapsUrl.isBlank()) {
            return true;
        }
        String trimmed = googleMapsUrl.trim();
        return trimmed.startsWith("https://") && !trimmed.contains(" ");
    }
}
