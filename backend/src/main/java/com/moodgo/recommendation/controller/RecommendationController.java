package com.moodgo.recommendation.controller;

import com.moodgo.common.ApiResponse;
import com.moodgo.recommendation.dto.QuickPickResponse;
import com.moodgo.recommendation.dto.RecommendationRequest;
import com.moodgo.recommendation.dto.RecommendationResponse;
import com.moodgo.recommendation.service.ContextScoringService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recommendations")
@RequiredArgsConstructor
@Tag(name = "Recommendations", description = "Context-aware place recommendations and Quick Pick (F03)")
public class RecommendationController {

    private final ContextScoringService contextScoringService;

    @PostMapping
    @Operation(summary = "Get top context-scored place recommendations based on weather, mood, distance, and rating")
    public ResponseEntity<ApiResponse<RecommendationResponse>> recommend(
            @Valid @RequestBody RecommendationRequest request
    ) {
        RecommendationResponse response = contextScoringService.recommend(request);
        return ResponseEntity.ok(ApiResponse.ok("Gợi ý địa điểm theo ngữ cảnh thành công", response));
    }

    @PostMapping("/quick-pick")
    @Operation(summary = "Random weighted quick pick from top context-scored places with Google Maps fallback")
    public ResponseEntity<ApiResponse<QuickPickResponse>> quickPick(
            @Valid @RequestBody RecommendationRequest request
    ) {
        QuickPickResponse response = contextScoringService.quickPick(request);
        return ResponseEntity.ok(ApiResponse.ok("Chọn nhanh địa điểm thành công", response));
    }
}
