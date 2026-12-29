package com.moodgo.recommendation.service;

import com.moodgo.places.dto.PlaceSummaryResponse;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.service.PlaceService;
import com.moodgo.recommendation.dto.FallbackSuggestionDto;
import com.moodgo.recommendation.dto.QuickPickResponse;
import com.moodgo.recommendation.dto.RecommendationRequest;
import com.moodgo.recommendation.dto.RecommendationResponse;
import com.moodgo.recommendation.dto.RecommendedPlaceDto;
import com.moodgo.weather.dto.WeatherResponse;
import com.moodgo.weather.service.WeatherService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ContextScoringServiceTest {

    @Mock
    private WeatherService weatherService;

    @Mock
    private PlaceService placeService;

    private ContextScoringService contextScoringService;

    @BeforeEach
    void setUp() {
        contextScoringService = new ContextScoringService(weatherService, placeService, new Random(42L));
    }

    @Test
    void recommendShouldComputeExactWeightedFormulaAndReturnTopFiveOrdered() {
        double lat = 21.0285;
        double lng = 105.8542;
        double radiusKm = 4.0;
        WeatherResponse rainyWeather = sampleWeather(lat, lng, "rainy", "RAIN", "Có mưa");

        // Place 1: Perfect match — weather=1.0, mood=1.0, distance=1 - (0.4/4.0)=0.9, rating=4.5/5=0.9
        // Total = 0.35*1.0 + 0.30*1.0 + 0.20*0.9 + 0.15*0.9 = 0.35 + 0.30 + 0.18 + 0.135 = 0.965 -> 0.97 (97%)
        PlaceSummaryResponse p1 = samplePlace(
                "Cà Phê Trứng Ấm Cúng",
                0.4,
                "4.50",
                List.of(
                        new PlaceTagDto("rainy", "WEATHER", "Trời mưa", new BigDecimal("1.00")),
                        new PlaceTagDto("chill", "MOOD", "Thư giãn / Chill", new BigDecimal("1.00"))
                )
        );

        // Place 2: Compatible indoor for rainy — weather=0.65, mood=0.80, distance=1 - (1.0/4.0)=0.75, rating=5.0/5=1.0
        // Total = 0.35*0.65 + 0.30*0.80 + 0.20*0.75 + 0.15*1.0 = 0.2275 + 0.24 + 0.15 + 0.15 = 0.7675 -> 0.77 (77%)
        PlaceSummaryResponse p2 = samplePlace(
                "Tiệm Trà Trong Nhà",
                1.0,
                "5.00",
                List.of(
                        new PlaceTagDto("indoor", "FEATURE", "Trong nhà / Có điều hòa", new BigDecimal("1.00")),
                        new PlaceTagDto("chill", "MOOD", "Thư giãn / Chill", new BigDecimal("0.80"))
                )
        );

        // Place 3: Weather only — weather=0.90, mood=0.35, distance=1 - (0.8/4.0)=0.80, rating=4.0/5=0.80
        // Total = 0.35*0.90 + 0.30*0.35 + 0.20*0.80 + 0.15*0.80 = 0.315 + 0.105 + 0.16 + 0.12 = 0.70
        PlaceSummaryResponse p3 = samplePlace(
                "Lẩu Nấm Ngày Mưa",
                0.8,
                "4.00",
                List.of(
                        new PlaceTagDto("rainy", "WEATHER", "Trời mưa", new BigDecimal("0.90"))
                )
        );

        // Place 4: Mood only — weather=0.40, mood=1.0, distance=1 - (2.0/4.0)=0.50, rating=4.5/5=0.90
        // Total = 0.35*0.40 + 0.30*1.0 + 0.20*0.50 + 0.15*0.90 = 0.14 + 0.30 + 0.10 + 0.135 = 0.675 -> 0.68
        PlaceSummaryResponse p4 = samplePlace(
                "Rooftop Chill",
                2.0,
                "4.50",
                List.of(
                        new PlaceTagDto("chill", "MOOD", "Thư giãn / Chill", new BigDecimal("1.00"))
                )
        );

        // Place 5: Neutral tags, closer — weather=0.40, mood=0.35, distance=1 - (0.5/4.0)=0.875, rating=4.0/5=0.80
        // Total = 0.35*0.40 + 0.30*0.35 + 0.20*0.875 + 0.15*0.80 = 0.14 + 0.105 + 0.175 + 0.12 = 0.54
        PlaceSummaryResponse p5 = samplePlace("Quán Gần Nhà", 0.5, "4.00", List.of());

        // Place 6: Lowest score (should be cut off by default Top 5 limit)
        PlaceSummaryResponse p6 = samplePlace("Quán Xa Ít Điểm", 3.8, "3.00", List.of());

        when(weatherService.getCurrentWeather(lat, lng)).thenReturn(rainyWeather);
        when(placeService.findNearby(lat, lng, radiusKm, null, null, false, 100))
                .thenReturn(List.of(p6, p4, p2, p5, p1, p3));

        RecommendationRequest request = new RecommendationRequest(
                lat, lng, "chill", null, radiusKm, null, false, null, null
        );
        RecommendationResponse response = contextScoringService.recommend(request);

        assertThat(response.weather()).isEqualTo(rainyWeather);
        assertThat(response.totalCandidates()).isEqualTo(6);
        assertThat(response.fallback()).isNull();
        assertThat(response.items()).hasSize(5);

        assertThat(response.items())
                .extracting(item -> item.place().name())
                .containsExactly(
                        "Cà Phê Trứng Ấm Cúng",
                        "Tiệm Trà Trong Nhà",
                        "Lẩu Nấm Ngày Mưa",
                        "Rooftop Chill",
                        "Quán Gần Nhà"
                );

        RecommendedPlaceDto top1 = response.items().get(0);
        assertThat(top1.score()).isEqualTo(0.97);
        assertThat(top1.matchPercent()).isEqualTo(97);
        assertThat(top1.scoreBreakdown().weather()).isEqualTo(1.0);
        assertThat(top1.scoreBreakdown().mood()).isEqualTo(1.0);
        assertThat(top1.scoreBreakdown().distance()).isEqualTo(0.9);
        assertThat(top1.scoreBreakdown().rating()).isEqualTo(0.9);
        assertThat(top1.scoreBreakdown().total()).isEqualTo(0.97);
        assertThat(top1.reason()).contains("trời mưa").contains("Thư giãn").contains("0.4 km");

        RecommendedPlaceDto top2 = response.items().get(1);
        assertThat(top2.score()).isEqualTo(0.77);
        assertThat(top2.scoreBreakdown().weather()).isEqualTo(0.65);
        assertThat(top2.scoreBreakdown().mood()).isEqualTo(0.8);
    }

    @Test
    void recommendWithoutMoodShouldUseNeutralMoodScoreAndTieBreakByDistance() {
        double lat = 21.0285;
        double lng = 105.8542;
        WeatherResponse coolWeather = sampleWeather(lat, lng, "cool", "CLOUDY", "Nhiều mây");

        PlaceSummaryResponse farther = samplePlace("Quán Xa Hơn", 1.2, "4.50", List.of(
                new PlaceTagDto("cool", "WEATHER", "Trời mát", new BigDecimal("1.00"))
        ));
        PlaceSummaryResponse closer = samplePlace("Quán Gần Hơn", 0.6, "4.50", List.of(
                new PlaceTagDto("cool", "WEATHER", "Trời mát", new BigDecimal("1.00"))
        ));

        when(weatherService.getCurrentWeather(lat, lng)).thenReturn(coolWeather);
        when(placeService.findNearby(lat, lng, 3.0, PlaceCategory.DRINK, 100000, true, 100))
                .thenReturn(List.of(farther, closer));

        RecommendationRequest request = new RecommendationRequest(
                lat, lng, null, 100000, 3.0, PlaceCategory.DRINK, true, 5, null
        );
        RecommendationResponse response = contextScoringService.recommend(request);

        assertThat(response.items()).hasSize(2);
        assertThat(response.items().get(0).place().name()).isEqualTo("Quán Gần Hơn");
        assertThat(response.items().get(0).scoreBreakdown().mood()).isEqualTo(0.7);
        assertThat(response.items().get(0).reason()).contains("Hợp trời mát mẻ").contains("0.6 km");
    }

    @Test
    void quickPickShouldSelectFromCandidatesAndRespectExcludePlaceIds() {
        double lat = 21.0285;
        double lng = 105.8542;
        WeatherResponse sunnyWeather = sampleWeather(lat, lng, "sunny", "CLEAR", "Trời quang đãng");

        PlaceSummaryResponse excludedPlace = samplePlace("Đã Chọn Trước Đó", 0.2, "5.00", List.of(
                new PlaceTagDto("sunny", "WEATHER", "Trời nắng đẹp", BigDecimal.ONE),
                new PlaceTagDto("dating", "MOOD", "Hẹn hò", BigDecimal.ONE)
        ));
        PlaceSummaryResponse candidateA = samplePlace("Quán Hồ Tây A", 0.5, "4.70", List.of(
                new PlaceTagDto("sunny", "WEATHER", "Trời nắng đẹp", BigDecimal.ONE)
        ));
        PlaceSummaryResponse candidateB = samplePlace("Quán Hồ Tây B", 0.9, "4.60", List.of(
                new PlaceTagDto("lake_view", "FEATURE", "View hồ", BigDecimal.ONE)
        ));

        when(weatherService.getCurrentWeather(lat, lng)).thenReturn(sunnyWeather);
        when(placeService.findNearby(lat, lng, 3.0, null, null, false, 100))
                .thenReturn(List.of(excludedPlace, candidateA, candidateB));

        RecommendationRequest request = new RecommendationRequest(
                lat, lng, "dating", null, 3.0, null, false, 5, List.of(excludedPlace.id())
        );

        QuickPickResponse response = contextScoringService.quickPick(request);

        assertThat(response.weather()).isEqualTo(sunnyWeather);
        assertThat(response.fallback()).isNull();
        assertThat(response.alternativesCount()).isEqualTo(1);
        assertThat(response.picked()).isNotNull();
        assertThat(response.picked().place().id()).isNotEqualTo(excludedPlace.id());
        assertThat(response.picked().place().id()).isIn(candidateA.id(), candidateB.id());
    }

    @Test
    void recommendAndQuickPickShouldReturnGoogleMapsFallbackWhenNoCandidatesFoundInDaNang() {
        double daNangLat = 16.0544;
        double daNangLng = 108.2022;
        WeatherResponse hotWeather = sampleWeather(daNangLat, daNangLng, "hot", "CLEAR", "Trời quang đãng");

        when(weatherService.getCurrentWeather(daNangLat, daNangLng)).thenReturn(hotWeather);
        when(placeService.findNearby(daNangLat, daNangLng, 3.0, PlaceCategory.DRINK, null, false, 100))
                .thenReturn(Collections.emptyList());

        RecommendationRequest request = new RecommendationRequest(
                daNangLat, daNangLng, "chill", null, 3.0, PlaceCategory.DRINK, false, 5, null
        );

        RecommendationResponse recResponse = contextScoringService.recommend(request);
        assertThat(recResponse.totalCandidates()).isZero();
        assertThat(recResponse.items()).isEmpty();
        assertThat(recResponse.fallback()).isNotNull();
        assertThat(recResponse.fallback().message()).isNotBlank();
        assertThat(recResponse.fallback().suggestedKeywords()).hasSize(3);
        assertThat(recResponse.fallback().suggestions()).hasSize(3);

        for (FallbackSuggestionDto suggestion : recResponse.fallback().suggestions()) {
            String expectedEncoded = URLEncoder.encode(suggestion.keyword(), StandardCharsets.UTF_8);
            assertThat(suggestion.label()).isNotBlank();
            assertThat(suggestion.googleMapsSearchUrl())
                    .isEqualTo("https://www.google.com/maps/search/?api=1&query=" + expectedEncoded);
        }

        QuickPickResponse quickPickResponse = contextScoringService.quickPick(request);
        assertThat(quickPickResponse.picked()).isNull();
        assertThat(quickPickResponse.alternativesCount()).isZero();
        assertThat(quickPickResponse.fallback()).isNotNull();
        assertThat(quickPickResponse.fallback().suggestedKeywords()).hasSize(3);
        assertThat(quickPickResponse.fallback().suggestions())
                .allSatisfy(s -> assertThat(s.googleMapsSearchUrl())
                        .startsWith("https://www.google.com/maps/search/?api=1&query="));
    }

    @Test
    void normalizedMoodShouldMapFrontendAliasesToCanonicalTags() {
        assertThat(new RecommendationRequest(21.0, 105.8, "relax", null, null, null, null, null, null).normalizedMood())
                .isEqualTo("chill");
        assertThat(new RecommendationRequest(21.0, 105.8, "date", null, null, null, null, null, null).normalizedMood())
                .isEqualTo("dating");
        assertThat(new RecommendationRequest(21.0, 105.8, "casual", null, null, null, null, null, null).normalizedMood())
                .isEqualTo("comfort");
    }

    private WeatherResponse sampleWeather(double lat, double lng, String bucket, String condition, String labelVi) {
        return new WeatherResponse(
                lat,
                lng,
                String.format("%.2f:%.2f", lat, lng),
                26.0,
                70,
                1,
                condition,
                labelVi,
                bucket,
                bucket,
                "AFTERNOON",
                "Buổi chiều",
                "Gợi ý theo thời tiết",
                false,
                false,
                Instant.parse("2026-10-15T08:00:00Z")
        );
    }

    @Test
    void recommendShouldPrioritizeRealGooglePhotosOverStockUnsplash() {
        double lat = 21.0285;
        double lng = 105.8542;
        WeatherResponse weather = sampleWeather(lat, lng, "cold", "CLOUDY", "Trời se lạnh");

        PlaceSummaryResponse stockPlace = samplePlaceWithImage(
                "Quán Seed Ảnh Mẫu",
                0.2,
                "4.90",
                "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1080&q=80",
                List.of(
                        new PlaceTagDto("cold", "WEATHER", "Trời lạnh", new BigDecimal("0.95")),
                        new PlaceTagDto("chill", "MOOD", "Thư giãn", new BigDecimal("0.95"))
                )
        );
        PlaceSummaryResponse realGooglePlace = samplePlaceWithImage(
                "Quán Thật Google Maps",
                1.0,
                "4.50",
                "https://lh3.googleusercontent.com/p/AF1QipRealPhoto=w800-h600-k-no",
                List.of(
                        new PlaceTagDto("cold", "WEATHER", "Trời lạnh", new BigDecimal("0.80"))
                )
        );

        when(weatherService.getCurrentWeather(lat, lng)).thenReturn(weather);
        when(placeService.findNearby(lat, lng, 5.0, null, null, false, 100))
                .thenReturn(List.of(stockPlace, realGooglePlace));

        RecommendationResponse response = contextScoringService.recommend(
                new RecommendationRequest(lat, lng, "chill", null, 5.0, null, false, 10, null)
        );

        assertThat(response.items()).hasSize(2);
        assertThat(response.items().get(0).place().name()).isEqualTo("Quán Thật Google Maps");
        assertThat(response.items().get(1).place().name()).isEqualTo("Quán Seed Ảnh Mẫu");
    }

    private PlaceSummaryResponse samplePlace(String name, double distanceKm, String rating, List<PlaceTagDto> tags) {
        return samplePlaceWithImage(name, distanceKm, rating, null, tags);
    }

    private PlaceSummaryResponse samplePlaceWithImage(
            String name,
            double distanceKm,
            String rating,
            String coverImageKey,
            List<PlaceTagDto> tags
    ) {
        return new PlaceSummaryResponse(
                UUID.randomUUID(),
                name,
                PlaceCategory.DRINK.name(),
                21.0285,
                105.8542,
                distanceKm,
                "Hoàn Kiếm, Hà Nội",
                "Hoàn Kiếm",
                Map.of("default", Map.of("open", "07:00", "close", "22:00")),
                true,
                35000,
                75000,
                0,
                5000,
                "https://maps.google.com/?q=21.0285,105.8542",
                coverImageKey,
                new BigDecimal(rating),
                100,
                "ACTIVE",
                tags
        );
    }
}
