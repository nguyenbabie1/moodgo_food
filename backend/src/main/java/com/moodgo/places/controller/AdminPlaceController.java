package com.moodgo.places.controller;

import com.moodgo.common.ApiResponse;
import com.moodgo.places.dto.PlaceSummaryResponse;
import com.moodgo.places.service.PlaceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/places")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Place Moderation", description = "Admin review workflow for community-suggested places (D20)")
@SecurityRequirement(name = "bearerAuth")
public class AdminPlaceController {

    private final PlaceService placeService;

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
