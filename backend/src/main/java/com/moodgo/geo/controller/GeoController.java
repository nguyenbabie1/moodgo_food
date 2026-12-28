package com.moodgo.geo.controller;

import com.moodgo.common.ApiResponse;
import com.moodgo.geo.dto.GeoLocationDto;
import com.moodgo.geo.service.GeoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/geo")
@RequiredArgsConstructor
@Tag(name = "Vietnam Geolocation", description = "Reverse geocoding and Vietnam nationwide location search")
public class GeoController {

    private final GeoService geoService;

    @GetMapping("/reverse")
    @Operation(summary = "Resolve latitude/longitude to Vietnam district & province label")
    public ResponseEntity<ApiResponse<GeoLocationDto>> reverse(
            @RequestParam double lat,
            @RequestParam double lng
    ) {
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            throw new IllegalArgumentException("Tọa độ GPS không hợp lệ");
        }
        return ResponseEntity.ok(ApiResponse.ok("Xác định khu vực thành công", geoService.reverseGeocode(lat, lng)));
    }

    @GetMapping("/search")
    @Operation(summary = "Search Vietnam provinces, cities, and addresses")
    public ResponseEntity<ApiResponse<List<GeoLocationDto>>> search(
            @RequestParam(required = false) String q
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Tìm kiếm địa điểm thành công", geoService.searchVietnamLocations(q)));
    }
}
