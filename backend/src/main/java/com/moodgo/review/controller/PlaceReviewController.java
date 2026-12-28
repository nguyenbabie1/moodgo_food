package com.moodgo.review.controller;

import com.moodgo.auth.entity.Role;
import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.common.ApiResponse;
import com.moodgo.review.dto.CreateReviewRequest;
import com.moodgo.review.dto.PlaceReviewItemResponse;
import com.moodgo.review.dto.PlaceReviewsBundleResponse;
import com.moodgo.review.service.PlaceReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/places/{placeId}/reviews")
@RequiredArgsConstructor
@Tag(name = "Place Reviews", description = "Direct MoodGo community reviews and Google Maps reviews")
public class PlaceReviewController {

    private final PlaceReviewService placeReviewService;

    @GetMapping
    @Operation(summary = "List MoodGo community reviews and top Google Maps reviews for a place")
    public ResponseEntity<ApiResponse<PlaceReviewsBundleResponse>> getReviews(
            @PathVariable UUID placeId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID currentUserId = principal != null ? principal.getId() : null;
        boolean isAdmin = principal != null && principal.getRole() == Role.ADMIN;
        PlaceReviewsBundleResponse bundle = placeReviewService.getPlaceReviews(placeId, currentUserId, isAdmin);
        return ResponseEntity.ok(ApiResponse.ok("Lấy danh sách đánh giá thành công", bundle));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Create or update current user's review for a place",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<PlaceReviewItemResponse>> upsertReview(
            @PathVariable UUID placeId,
            @Valid @RequestBody CreateReviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        PlaceReviewItemResponse saved = placeReviewService.upsertMyReview(placeId, principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Gửi đánh giá thành công", saved));
    }

    @DeleteMapping("/{reviewId}")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Delete own review (or any review as Admin)",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<Void>> deleteReview(
            @PathVariable UUID placeId,
            @PathVariable UUID reviewId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        boolean isAdmin = principal.getRole() == Role.ADMIN;
        placeReviewService.deleteReview(placeId, reviewId, principal.getId(), isAdmin);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa đánh giá thành công", null));
    }
}
