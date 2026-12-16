package com.moodgo.weather.controller;

import com.moodgo.common.ApiResponse;
import com.moodgo.weather.dto.WeatherResponse;
import com.moodgo.weather.service.WeatherService;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/weather")
@RequiredArgsConstructor
public class WeatherController {

    private final WeatherService weatherService;

    @GetMapping("/current")
    public ResponseEntity<ApiResponse<WeatherResponse>> getCurrentWeather(
            @RequestParam
            @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            double lat,
            @RequestParam
            @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            double lng
    ) {
        WeatherResponse response = weatherService.getCurrentWeather(lat, lng);
        return ResponseEntity.ok(ApiResponse.ok("Lấy thông tin thời tiết thành công", response));
    }
}
