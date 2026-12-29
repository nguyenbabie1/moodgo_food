package com.moodgo.places.controller;

import com.moodgo.common.ApiResponse;
import com.moodgo.places.dto.AdminPlaceImageItem;
import com.moodgo.places.dto.AdminPlaceImagePageResponse;
import com.moodgo.places.dto.PlaceSummaryResponse;
import com.moodgo.places.dto.SyncRealImagesResponse;
import com.moodgo.places.dto.UpdatePlaceCoverImageRequest;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.service.PlaceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/places")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Place Moderation", description = "Admin review workflow and cover image management for places")
@SecurityRequirement(name = "bearerAuth")
public class AdminPlaceController {

    private final PlaceService placeService;

    @GetMapping
    @Operation(summary = "List all places with pagination, search, and category filter for cover image management")
    public ResponseEntity<ApiResponse<AdminPlaceImagePageResponse>> listPlaces(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) PlaceCategory category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        AdminPlaceImagePageResponse response = placeService.listAdminPlaces(search, category, page, size);
        return ResponseEntity.ok(ApiResponse.ok("Lấy danh sách địa điểm thành công", response));
    }

    @PatchMapping("/{id}/cover-image")
    @Operation(summary = "Update or clear cover image for a place")
    public ResponseEntity<ApiResponse<AdminPlaceImageItem>> updateCoverImage(
            @PathVariable UUID id,
            @Valid @RequestBody UpdatePlaceCoverImageRequest request
    ) {
        AdminPlaceImageItem updated = placeService.updatePlaceCoverImage(id, request.coverImageKey());
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật ảnh đại diện địa điểm thành công", updated));
    }

    @PostMapping("/sync-real-images")
    @Operation(summary = "Batch replace stock Unsplash cover images with real Google Maps photos via Serper or Google Places")
    public ResponseEntity<ApiResponse<SyncRealImagesResponse>> syncRealImages(
            @RequestParam(defaultValue = "10") int batchSize
    ) {
        SyncRealImagesResponse result = placeService.syncRealImagesForStockPlaces(batchSize);
        return ResponseEntity.ok(ApiResponse.ok("Đồng bộ ảnh thật Google Maps hoàn tất", result));
    }

    @GetMapping("/pending")
    @Operation(summary = "List all pending community-suggested places (newest first)")
    public ResponseEntity<ApiResponse<List<PlaceSummaryResponse>>> listPendingPlaces() {
        List<PlaceSummaryResponse> pending = placeService.listPendingPlaces();
        return ResponseEntity.ok(ApiResponse.ok("Lấy danh sách địa điểm chờ duyệt thành công", pending));
    }

    @PatchMapping("/{id}/approve")
    @Operation(summary = "Approve a pending place (PENDING -> ACTIVE)")
    public ResponseEntity<ApiResponse<PlaceSummaryResponse>> approvePlace(@PathVariable UUID id) {
        PlaceSummaryResponse approved = placeService.approvePlace(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã phê duyệt địa điểm thành công", approved));
    }

    @PatchMapping("/{id}/reject")
    @Operation(summary = "Reject a pending place (PENDING -> REJECTED)")
    public ResponseEntity<ApiResponse<PlaceSummaryResponse>> rejectPlace(@PathVariable UUID id) {
        PlaceSummaryResponse rejected = placeService.rejectPlace(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã từ chối địa điểm đề xuất", rejected));
    }
}
