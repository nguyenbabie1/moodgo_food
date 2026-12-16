package com.moodgo.dayplan.controller;

import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.common.ApiResponse;
import com.moodgo.dayplan.dto.DayPlanDraftResponse;
import com.moodgo.dayplan.dto.DayPlanGenerateRequest;
import com.moodgo.dayplan.dto.DayPlanItemResponse;
import com.moodgo.dayplan.dto.DayPlanResponse;
import com.moodgo.dayplan.dto.DayPlanSaveRequest;
import com.moodgo.dayplan.dto.DayPlanSwapItemRequest;
import com.moodgo.dayplan.dto.DayPlanSwapPreviewRequest;
import com.moodgo.dayplan.service.DayPlanGeneratorService;
import com.moodgo.dayplan.service.DayPlanService;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/day-plans")
@RequiredArgsConstructor
@Tag(name = "Day Planner", description = "F05: Auto Day Planner & Budget Estimator")
public class DayPlanController {

    private final DayPlanGeneratorService dayPlanGeneratorService;
    private final DayPlanService dayPlanService;

    @PostMapping("/generate")
    @Operation(summary = "Generate a 3-4 stop day plan draft with automatic budget allocation & nearest-neighbor chaining")
    public ResponseEntity<ApiResponse<DayPlanDraftResponse>> generateDraft(
            @Valid @RequestBody DayPlanGenerateRequest request
    ) {
        DayPlanDraftResponse draft = dayPlanGeneratorService.generateDraft(request);
        return ResponseEntity.ok(ApiResponse.ok("Tạo lịch trình gợi ý thành công", draft));
    }

    @PostMapping("/swap-preview")
    @Operation(summary = "Preview a replacement place for a single slot in an unsaved draft")
    public ResponseEntity<ApiResponse<DayPlanItemResponse>> swapPreview(
            @Valid @RequestBody DayPlanSwapPreviewRequest request
    ) {
        DayPlanItemResponse replacement = dayPlanGeneratorService.previewSwap(request);
        return ResponseEntity.ok(ApiResponse.ok("Đổi địa điểm gợi ý thành công", replacement));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Save a day plan to the authenticated user's account",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<DayPlanResponse>> savePlan(
            @Valid @RequestBody DayPlanSaveRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        DayPlanResponse saved = dayPlanService.savePlan(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Lưu lịch trình thành công", saved));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "List authenticated user's saved day plans ordered newest first",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<List<DayPlanResponse>>> listMyPlans(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        List<DayPlanResponse> plans = dayPlanService.listUserPlans(userId);
        return ResponseEntity.ok(ApiResponse.ok("Lấy danh sách lịch trình thành công", plans));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Get details of an authenticated user's own day plan",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<DayPlanResponse>> getMyPlan(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        DayPlanResponse plan = dayPlanService.getUserPlan(userId, id);
        return ResponseEntity.ok(ApiResponse.ok("Lấy chi tiết lịch trình thành công", plan));
    }

    @PatchMapping("/{id}/items/{itemId}/swap")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Swap a single item in a saved day plan with a new matching place",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<DayPlanResponse>> swapSavedItem(
            @PathVariable UUID id,
            @PathVariable UUID itemId,
            @Valid @RequestBody(required = false) DayPlanSwapItemRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        DayPlanResponse updated = dayPlanService.swapPlanItem(userId, id, itemId, request);
        return ResponseEntity.ok(ApiResponse.ok("Đổi địa điểm trong lịch trình thành công", updated));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Delete an authenticated user's saved day plan",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<Void>> deleteMyPlan(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        dayPlanService.deleteUserPlan(userId, id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa lịch trình thành công", null));
    }

    @GetMapping("/shared/{slug}")
    @Operation(summary = "View a publicly shared day plan by share slug (without owner PII)")
    public ResponseEntity<ApiResponse<DayPlanResponse>> getSharedPlan(
            @PathVariable String slug
    ) {
        DayPlanResponse plan = dayPlanService.getSharedPlan(slug);
        return ResponseEntity.ok(ApiResponse.ok("Lấy lịch trình chia sẻ thành công", plan));
    }

    @PostMapping("/shared/{slug}/clone")
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Clone a shared day plan into the authenticated user's account",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<DayPlanResponse>> cloneSharedPlan(
            @PathVariable String slug,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = principal != null ? principal.getId() : null;
        DayPlanResponse cloned = dayPlanService.cloneSharedPlan(userId, slug);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Sao chép lịch trình thành công", cloned));
    }
}
