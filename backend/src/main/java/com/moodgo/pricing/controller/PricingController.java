package com.moodgo.pricing.controller;

import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.common.ApiResponse;
import com.moodgo.pricing.dto.PlacePricingSummaryResponse;
import com.moodgo.pricing.dto.PriceUpdateRequest;
import com.moodgo.pricing.service.PricingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/places")
@RequiredArgsConstructor
@Tag(name = "Community Pricing", description = "2-tier place pricing & 6-month community median updates (D18)")
public class PricingController {

    private final PricingService pricingService;

    @GetMapping("/{placeId}/pricing")
    @Operation(summary = "Get 2-tier pricing summary for an active place (community 6-month median or estimated default)")
    public ResponseEntity<ApiResponse<PlacePricingSummaryResponse>> getPricingSummary(
            @PathVariable UUID placeId
    ) {
        PlacePricingSummaryResponse summary = pricingService.getPricingSummary(placeId);
        return ResponseEntity.ok(ApiResponse.ok("Lấy thông tin giá địa điểm thành công", summary));
    }

    @PostMapping("/{placeId}/price-updates")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Submit a community price update for an active place",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<PlacePricingSummaryResponse>> submitPriceUpdate(
            @PathVariable UUID placeId,
            @Valid @RequestBody PriceUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        PlacePricingSummaryResponse summary = pricingService.submitPriceUpdate(placeId, userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Cập nhật giá cộng đồng thành công", summary));
    }

    @PostMapping("/{placeId}/price-updates/confirm")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Confirm that the latest price of an active place is still accurate",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<PlacePricingSummaryResponse>> confirmLatestPrice(
            @PathVariable UUID placeId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        PlacePricingSummaryResponse summary = pricingService.confirmLatestPrice(placeId, userId);
        return ResponseEntity.ok(ApiResponse.ok("Xác nhận giá địa điểm thành công", summary));
    }
}
