package com.moodgo.places.controller;

import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.common.ApiResponse;
import com.moodgo.media.dto.LoadedMedia;
import com.moodgo.places.dto.ContextTagResponse;
import com.moodgo.places.dto.PlaceSummaryResponse;
import com.moodgo.places.dto.PlaceUpsertRequest;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.provider.GooglePlacesProvider;
import com.moodgo.places.service.PlaceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Validated
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Places & Context Tags", description = "PostGIS nearby places search, Google Maps text search & photo proxy, place details, and Admin CRUD")
public class PlaceController {

    private final PlaceService placeService;
    private final GooglePlacesProvider googlePlacesProvider;

    @GetMapping("/places/autocomplete")
    @Operation(summary = "Instant accent-insensitive type-ahead suggestions from PostGIS cache (0 external API credits)")
    public ResponseEntity<ApiResponse<List<PlaceSummaryResponse>>> autocompletePlaces(
            @RequestParam
            @Size(min = 1, max = 100, message = "Từ khóa tìm kiếm tối đa 100 ký tự")
            String q,
            @RequestParam(required = false)
            @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            Double lat,
            @RequestParam(required = false)
            @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            Double lng,
            @RequestParam(defaultValue = "8")
            @Min(value = 1, message = "Giới hạn tối thiểu là 1")
            @Max(value = 12, message = "Giới hạn tối đa là 12")
            int limit
    ) {
        List<PlaceSummaryResponse> results = placeService.autocompletePlaces(q, lat, lng, limit);
        return ResponseEntity.ok(ApiResponse.ok("Gợi ý địa điểm thành công", results));
    }

    @GetMapping("/places/search")
    @Operation(summary = "Search places by keyword across Vietnam (Google Places Text Search + PostGIS cache)")
    public ResponseEntity<ApiResponse<List<PlaceSummaryResponse>>> searchPlaces(
            @RequestParam
            @Size(min = 1, max = 100, message = "Từ khóa tìm kiếm tối đa 100 ký tự")
            String q,
            @RequestParam(required = false)
            @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            Double lat,
            @RequestParam(required = false)
            @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            Double lng,
            @RequestParam(defaultValue = "15.0")
            @DecimalMin(value = "1.0", message = "Bán kính tối thiểu là 1 km")
            @DecimalMax(value = "50.0", message = "Bán kính tối đa là 50 km")
            double radiusKm,
            @RequestParam(defaultValue = "12")
            @Min(value = 1, message = "Giới hạn tối thiểu là 1")
            @Max(value = 20, message = "Giới hạn tối đa là 20")
            int limit
    ) {
        List<PlaceSummaryResponse> results = placeService.searchPlaces(q, lat, lng, radiusKm, limit);
        return ResponseEntity.ok(ApiResponse.ok("Tìm kiếm địa điểm thành công", results));
    }

    @GetMapping("/places/google-photo")
    @Operation(summary = "Secure server-side proxy for Google Place photos (hides API key & caches 7 days)")
    public ResponseEntity<byte[]> getGooglePhoto(
            @RequestParam String name,
            @RequestParam(defaultValue = "800") int maxWidth
    ) {
        LoadedMedia media = googlePlacesProvider.fetchPlacePhoto(name, maxWidth);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(7, TimeUnit.DAYS).cachePublic())
                .contentType(MediaType.parseMediaType(media.contentType()))
                .body(media.bytes());
    }

    @GetMapping("/places/nearby")
    @Operation(summary = "Find nearby active places within a radius using PostGIS")
    public ResponseEntity<ApiResponse<List<PlaceSummaryResponse>>> findNearby(
            @RequestParam
            @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            double lat,
            @RequestParam
            @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            double lng,
            @RequestParam(defaultValue = "3.0")
            @DecimalMin(value = "0.1", message = "Bán kính tối thiểu là 0.1 km")
            @DecimalMax(value = "50.0", message = "Bán kính tối đa là 50 km")
            double radiusKm,
            @RequestParam(required = false) PlaceCategory category,
            @RequestParam(required = false)
            @Min(value = 0, message = "Ngân sách tối đa phải >= 0")
            Integer maxBudget,
            @RequestParam(defaultValue = "false") boolean openNow,
            @RequestParam(defaultValue = "50")
            @Min(value = 1, message = "Giới hạn kết quả tối thiểu là 1")
            @Max(value = 50, message = "Giới hạn kết quả tối đa là 50")
            int limit
    ) {
        List<PlaceSummaryResponse> places = placeService.findNearby(
                lat, lng, radiusKm, category, maxBudget, openNow, limit
        );
        return ResponseEntity.ok(ApiResponse.ok("Lấy danh sách địa điểm lân cận thành công", places));
    }

    @GetMapping("/places/{id}")
    @Operation(summary = "Get place detail by ID with optional distance calculation")
    public ResponseEntity<ApiResponse<PlaceSummaryResponse>> getById(
            @PathVariable UUID id,
            @RequestParam(required = false)
            @DecimalMin(value = "-90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            @DecimalMax(value = "90.0", message = "Vĩ độ phải nằm trong khoảng -90 đến 90")
            Double lat,
            @RequestParam(required = false)
            @DecimalMin(value = "-180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            @DecimalMax(value = "180.0", message = "Kinh độ phải nằm trong khoảng -180 đến 180")
            Double lng
    ) {
        PlaceSummaryResponse place = placeService.getById(id, lat, lng);
        return ResponseEntity.ok(ApiResponse.ok("Lấy thông tin địa điểm thành công", place));
    }

    @GetMapping("/context-tags")
    @Operation(summary = "List all curated mood, weather, occasion, and feature context tags")
    public ResponseEntity<ApiResponse<List<ContextTagResponse>>> listContextTags() {
        List<ContextTagResponse> tags = placeService.listContextTags();
        return ResponseEntity.ok(ApiResponse.ok("Lấy danh sách thẻ ngữ cảnh thành công", tags));
    }

    @PostMapping("/places/suggest")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Suggest a new community place (creates PENDING place awaiting Admin approval)",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<PlaceSummaryResponse>> suggestPlace(
            @Valid @RequestBody PlaceUpsertRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        PlaceSummaryResponse suggested = placeService.suggestPlace(request, userId);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đề xuất địa điểm mới thành công. Địa điểm đang chờ quản trị viên duyệt.", suggested));
    }

    @PostMapping("/places")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(
            summary = "Create a new curated place (Admin only)",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<PlaceSummaryResponse>> createPlace(
            @Valid @RequestBody PlaceUpsertRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID createdBy = principal != null ? principal.getId() : null;
        PlaceSummaryResponse created = placeService.createPlace(request, createdBy);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo địa điểm mới thành công", created));
    }

    @PutMapping("/places/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(
            summary = "Update an existing place (Admin only)",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<PlaceSummaryResponse>> updatePlace(
            @PathVariable UUID id,
            @Valid @RequestBody PlaceUpsertRequest request
    ) {
        PlaceSummaryResponse updated = placeService.updatePlace(id, request);
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật địa điểm thành công", updated));
    }

    @DeleteMapping("/places/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(
            summary = "Soft-archive a place (Admin only)",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<Void>> deletePlace(@PathVariable UUID id) {
        placeService.deletePlace(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã ẩn địa điểm thành công", null));
    }
}
