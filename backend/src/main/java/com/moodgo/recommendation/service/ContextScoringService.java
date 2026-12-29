package com.moodgo.recommendation.service;

import com.moodgo.places.dto.PlaceSummaryResponse;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.service.PlaceService;
import com.moodgo.recommendation.dto.FallbackSuggestionDto;
import com.moodgo.recommendation.dto.GoogleMapsFallbackDto;
import com.moodgo.recommendation.dto.QuickPickResponse;
import com.moodgo.recommendation.dto.RecommendationRequest;
import com.moodgo.recommendation.dto.RecommendationResponse;
import com.moodgo.recommendation.dto.RecommendedPlaceDto;
import com.moodgo.recommendation.dto.ScoreBreakdownDto;
import com.moodgo.weather.dto.WeatherResponse;
import com.moodgo.weather.service.WeatherService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.Set;
import java.util.UUID;

@Service
public class ContextScoringService {

    public static final double WEIGHT_WEATHER = 0.35;
    public static final double WEIGHT_MOOD = 0.30;
    public static final double WEIGHT_DISTANCE = 0.20;
    public static final double WEIGHT_RATING = 0.15;

    private static final int CANDIDATE_FETCH_LIMIT = 100;
    private static final int QUICK_PICK_POOL_SIZE = 15;
    private static final double WEATHER_COMPATIBLE_SCORE = 0.65;
    private static final double WEATHER_DEFAULT_SCORE = 0.40;
    private static final double MOOD_NO_MATCH_SCORE = 0.35;
    private static final double MOOD_NEUTRAL_SCORE = 0.70;
    private static final String GOOGLE_MAPS_SEARCH_PREFIX = "https://www.google.com/maps/search/?api=1&query=";

    private static final Set<String> INDOOR_FRIENDLY_BUCKETS = Set.of("rainy", "cold", "hot", "humid");
    private static final Set<String> OUTDOOR_FRIENDLY_BUCKETS = Set.of("sunny", "cool");
    private static final Set<String> OUTDOOR_FEATURE_TAGS = Set.of("outdoor", "rooftop", "lake_view");

    private static final Map<String, String> WEATHER_LABEL_VI = Map.of(
            "rainy", "trời mưa",
            "cold", "trời se lạnh",
            "hot", "trời nóng",
            "humid", "trời nồm ẩm",
            "sunny", "trời nắng đẹp",
            "cool", "trời mát mẻ"
    );

    private static final Map<String, String> MOOD_LABEL_VI = Map.of(
            "chill", "Thư giãn",
            "energize", "Nạp năng lượng",
            "dating", "Hẹn hò",
            "hangout", "Tụ tập bạn bè",
            "deadline", "Chạy deadline",
            "healing", "Chữa lành",
            "comfort", "Ấm áp"
    );

    private final WeatherService weatherService;
    private final PlaceService placeService;
    private final Random random;

    @Autowired
    public ContextScoringService(WeatherService weatherService, PlaceService placeService) {
        this(weatherService, placeService, new SecureRandom());
    }

    public ContextScoringService(WeatherService weatherService, PlaceService placeService, Random random) {
        this.weatherService = weatherService;
        this.placeService = placeService;
        this.random = random;
    }

    public RecommendationResponse recommend(RecommendationRequest req) {
        ScoringPipelineResult result = executePipeline(req);
        if (result.candidates().isEmpty()) {
            GoogleMapsFallbackDto fallback = buildGoogleMapsFallback(result.weather(), req);
            return new RecommendationResponse(result.weather(), 0, Collections.emptyList(), fallback);
        }

        int limit = req.resolvedLimit();
        List<RecommendedPlaceDto> topItems = result.candidates().stream()
                .limit(limit)
                .toList();

        return new RecommendationResponse(
                result.weather(),
                result.candidates().size(),
                topItems,
                null
        );
    }

    public QuickPickResponse quickPick(RecommendationRequest req) {
        ScoringPipelineResult result = executePipeline(req);
        if (result.candidates().isEmpty()) {
            GoogleMapsFallbackDto fallback = buildGoogleMapsFallback(result.weather(), req);
            return new QuickPickResponse(result.weather(), null, 0, fallback);
        }

        List<RecommendedPlaceDto> pool = result.candidates().stream()
                .limit(QUICK_PICK_POOL_SIZE)
                .toList();
        RecommendedPlaceDto picked = pickWeightedRandom(pool);

        return new QuickPickResponse(
                result.weather(),
                picked,
                Math.max(0, result.candidates().size() - 1),
                null
        );
    }

    private ScoringPipelineResult executePipeline(RecommendationRequest req) {
        double radiusKm = req.resolvedRadiusKm();
        boolean openNow = req.resolvedOpenNow();
        String normalizedMood = req.normalizedMood();

        WeatherResponse weather = weatherService.getCurrentWeather(req.lat(), req.lng());
        List<PlaceSummaryResponse> nearby = placeService.findNearby(
                req.lat(),
                req.lng(),
                radiusKm,
                req.category(),
                req.maxBudget(),
                openNow,
                CANDIDATE_FETCH_LIMIT
        );

        if (nearby == null || nearby.isEmpty()) {
            return new ScoringPipelineResult(weather, Collections.emptyList());
        }

        Set<UUID> excludedIds = buildExcludedIdSet(req.excludePlaceIds());
        String weatherBucket = normalizeCode(weather != null ? weather.weatherBucket() : null);

        List<RecommendedPlaceDto> scored = nearby.stream()
                .filter(Objects::nonNull)
                .filter(place -> place.id() == null || !excludedIds.contains(place.id()))
                .map(place -> scorePlace(place, weatherBucket, normalizedMood, radiusKm))
                .sorted(Comparator
                        .comparing((RecommendedPlaceDto dto) -> hasStockOrMissingPhoto(dto.place()))
                        .thenComparing(Comparator.comparingDouble(RecommendedPlaceDto::score).reversed())
                        .thenComparingDouble(dto -> dto.place().distanceKm() != null
                                ? dto.place().distanceKm()
                                : Double.MAX_VALUE)
                        .thenComparing(
                                dto -> dto.place().avgRating() != null ? dto.place().avgRating().doubleValue() : 0.0,
                                Comparator.reverseOrder()
                        ))
                .toList();

        return new ScoringPipelineResult(weather, scored);
    }

    private boolean hasStockOrMissingPhoto(PlaceSummaryResponse place) {
        if (place == null || place.coverImageKey() == null || place.coverImageKey().isBlank()) {
            return true;
        }
        return place.coverImageKey().toLowerCase(Locale.ROOT).contains("images.unsplash.com");
    }

    private RecommendedPlaceDto scorePlace(
            PlaceSummaryResponse place,
            String weatherBucket,
            String normalizedMood,
            double radiusKm
    ) {
        List<PlaceTagDto> tags = place.tags() != null ? place.tags() : Collections.emptyList();

        WeatherMatch weatherMatch = computeWeatherScore(tags, weatherBucket);
        MoodMatch moodMatch = computeMoodScore(tags, normalizedMood);
        double wDistance = computeDistanceScore(place.distanceKm(), radiusKm);
        double wRating = computeRatingScore(place);

        double rawTotal = WEIGHT_WEATHER * weatherMatch.score()
                + WEIGHT_MOOD * moodMatch.score()
                + WEIGHT_DISTANCE * wDistance
                + WEIGHT_RATING * wRating;
        double total = round2(clamp01(rawTotal));
        int matchPercent = (int) Math.round(total * 100.0);

        ScoreBreakdownDto breakdown = new ScoreBreakdownDto(
                round2(weatherMatch.score()),
                round2(moodMatch.score()),
                round2(wDistance),
                round2(wRating),
                total
        );

        String reason = buildReason(place, weatherBucket, weatherMatch, normalizedMood, moodMatch);
        return new RecommendedPlaceDto(place, total, matchPercent, reason, breakdown);
    }

    private WeatherMatch computeWeatherScore(List<PlaceTagDto> tags, String weatherBucket) {
        if (weatherBucket == null) {
            return new WeatherMatch(WEATHER_DEFAULT_SCORE, false, false);
        }

        for (PlaceTagDto tag : tags) {
            if ("WEATHER".equalsIgnoreCase(tag.groupType())
                    && weatherBucket.equalsIgnoreCase(normalizeCode(tag.code()))) {
                double weight = tag.weight() != null ? clamp01(tag.weight().doubleValue()) : 1.0;
                return new WeatherMatch(weight, true, false);
            }
        }

        if (INDOOR_FRIENDLY_BUCKETS.contains(weatherBucket) && hasFeatureTag(tags, Set.of("indoor"))) {
            return new WeatherMatch(WEATHER_COMPATIBLE_SCORE, false, true);
        }
        if (OUTDOOR_FRIENDLY_BUCKETS.contains(weatherBucket) && hasFeatureTag(tags, OUTDOOR_FEATURE_TAGS)) {
            return new WeatherMatch(WEATHER_COMPATIBLE_SCORE, false, true);
        }

        return new WeatherMatch(WEATHER_DEFAULT_SCORE, false, false);
    }

    private MoodMatch computeMoodScore(List<PlaceTagDto> tags, String normalizedMood) {
        if (normalizedMood == null) {
            return new MoodMatch(MOOD_NEUTRAL_SCORE, false, null);
        }

        for (PlaceTagDto tag : tags) {
            if ("MOOD".equalsIgnoreCase(tag.groupType())
                    && normalizedMood.equalsIgnoreCase(normalizeCode(tag.code()))) {
                double weight = tag.weight() != null ? clamp01(tag.weight().doubleValue()) : 1.0;
                return new MoodMatch(weight, true, tag.labelVi());
            }
        }

        return new MoodMatch(MOOD_NO_MATCH_SCORE, false, null);
    }

    private double computeDistanceScore(Double distanceKm, double radiusKm) {
        double effectiveRadius = Math.max(radiusKm, 0.5);
        if (distanceKm == null) {
            return 0.0;
        }
        double safeDistance = Math.max(0.0, distanceKm);
        return clamp01(Math.max(0.0, 1.0 - (safeDistance / effectiveRadius)));
    }

    private double computeRatingScore(PlaceSummaryResponse place) {
        if (place.avgRating() == null) {
            return 0.0;
        }
        return clamp01(place.avgRating().doubleValue() / 5.0);
    }

    private boolean hasFeatureTag(List<PlaceTagDto> tags, Set<String> featureCodes) {
        for (PlaceTagDto tag : tags) {
            if ("FEATURE".equalsIgnoreCase(tag.groupType())) {
                String code = normalizeCode(tag.code());
                if (code != null && featureCodes.contains(code)) {
                    return true;
                }
            }
        }
        return false;
    }

    private String buildReason(
            PlaceSummaryResponse place,
            String weatherBucket,
            WeatherMatch weatherMatch,
            String normalizedMood,
            MoodMatch moodMatch
    ) {
        boolean weatherGood = weatherMatch.directMatch() || weatherMatch.compatibleMatch();
        boolean moodGood = normalizedMood != null && moodMatch.directMatch();

        String weatherLabel = WEATHER_LABEL_VI.getOrDefault(
                weatherBucket != null ? weatherBucket : "cool",
                "thời tiết hiện tại"
        );
        String moodLabel = resolveMoodLabel(normalizedMood, moodMatch.labelVi());

        StringBuilder reason = new StringBuilder();
        if (weatherGood && moodGood) {
            reason.append("Hợp ").append(weatherLabel).append(" & tâm trạng ").append(moodLabel);
        } else if (weatherGood) {
            if (weatherMatch.compatibleMatch() && "rainy".equals(weatherBucket)) {
                reason.append("Không gian trong nhà hợp trời mưa");
            } else {
                reason.append("Hợp ").append(weatherLabel);
            }
        } else if (moodGood) {
            reason.append("Phù hợp tâm trạng ").append(moodLabel);
        } else if (place.avgRating() != null && place.avgRating().doubleValue() >= 4.5) {
            reason.append(String.format(Locale.US, "Được đánh giá cao (%.1f★)", place.avgRating().doubleValue()));
        } else {
            reason.append("Địa điểm phù hợp gần bạn");
        }

        if (place.distanceKm() != null) {
            reason.append(String.format(Locale.US, " · Cách bạn %.1f km", place.distanceKm()));
        }

        return reason.toString();
    }

    private String resolveMoodLabel(String normalizedMood, String tagLabelVi) {
        if (normalizedMood == null) {
            return "";
        }
        String mapped = MOOD_LABEL_VI.get(normalizedMood);
        if (mapped != null) {
            return mapped;
        }
        if (tagLabelVi != null && !tagLabelVi.isBlank()) {
            return tagLabelVi;
        }
        return normalizedMood;
    }

    private RecommendedPlaceDto pickWeightedRandom(List<RecommendedPlaceDto> pool) {
        if (pool.size() == 1) {
            return pool.get(0);
        }

        double[] weights = new double[pool.size()];
        double totalWeight = 0.0;
        for (int i = 0; i < pool.size(); i++) {
            double effectiveScore = Math.max(pool.get(i).score(), 0.05);
            double weight = Math.pow(effectiveScore, 2);
            weights[i] = weight;
            totalWeight += weight;
        }

        double threshold = random.nextDouble() * totalWeight;
        double cumulative = 0.0;
        for (int i = 0; i < pool.size(); i++) {
            cumulative += weights[i];
            if (threshold < cumulative) {
                return pool.get(i);
            }
        }
        return pool.get(pool.size() - 1);
    }

    private GoogleMapsFallbackDto buildGoogleMapsFallback(WeatherResponse weather, RecommendationRequest req) {
        String weatherBucket = normalizeCode(weather != null ? weather.weatherBucket() : "cool");
        String normalizedMood = req.normalizedMood();
        PlaceCategory category = req.category();

        List<SuggestionSpec> specs = resolveFallbackSpecs(weatherBucket, normalizedMood, category);
        List<FallbackSuggestionDto> suggestions = specs.stream()
                .map(spec -> new FallbackSuggestionDto(
                        spec.label(),
                        spec.keyword(),
                        buildGoogleMapsSearchUrl(spec.keyword())
                ))
                .toList();
        List<String> keywords = suggestions.stream()
                .map(FallbackSuggestionDto::keyword)
                .toList();

        String weatherLabel = WEATHER_LABEL_VI.getOrDefault(
                weatherBucket != null ? weatherBucket : "cool",
                "thời tiết hiện tại"
        );
        String message = "Chưa có địa điểm MoodGo trong khu vực bạn chọn. "
                + "Bạn có thể mở nhanh Google Maps với các gợi ý hợp " + weatherLabel + ":";

        return new GoogleMapsFallbackDto(message, keywords, suggestions);
    }

    private List<SuggestionSpec> resolveFallbackSpecs(
            String weatherBucket,
            String normalizedMood,
            PlaceCategory category
    ) {
        String bucket = weatherBucket != null ? weatherBucket : "cool";

        if (category == PlaceCategory.FOOD) {
            return switch (bucket) {
                case "rainy", "cold" -> List.of(
                        new SuggestionSpec("Lẩu nướng nóng hổi", "lẩu nướng gần đây"),
                        new SuggestionSpec("Phở & bún nóng", "phở bò nóng gần đây"),
                        new SuggestionSpec("Quán ăn ấm cúng trong nhà", "quán ăn ngon trong nhà gần đây")
                );
                case "hot", "humid" -> List.of(
                        new SuggestionSpec("Quán ăn có điều hòa", "nhà hàng điều hòa mát gần đây"),
                        new SuggestionSpec("Bún chả / Bún trộn thanh mát", "bún trộn bún chả gần đây"),
                        new SuggestionSpec("Gỏi cuốn & món nhẹ", "gỏi cuốn món ăn nhẹ gần đây")
                );
                default -> List.of(
                        new SuggestionSpec("Quán ăn địa phương nổi bật", "quán ăn ngon gần đây"),
                        new SuggestionSpec("Nướng / Lẩu tụ tập", "quán nướng ngon gần đây"),
                        new SuggestionSpec("Ẩm thực đường phố", "ăn vặt ngon gần đây")
                );
            };
        }

        if (category == PlaceCategory.DRINK) {
            if ("deadline".equals(normalizedMood)) {
                return List.of(
                        new SuggestionSpec("Quán cà phê yên tĩnh làm việc", "quán cafe yên tĩnh có wifi gần đây"),
                        new SuggestionSpec("Coffee workspace có ổ cắm", "cafe làm việc ổ cắm gần đây"),
                        new SuggestionSpec("Trà & cà phê ngồi lâu", "quán cà phê học bài gần đây")
                );
            }
            return switch (bucket) {
                case "rainy", "cold" -> List.of(
                        new SuggestionSpec("Cà phê ấm cúng trong nhà", "quán cafe ấm cúng gần đây"),
                        new SuggestionSpec("Cà phê trứng / đồ uống nóng", "cà phê trứng đồ uống nóng gần đây"),
                        new SuggestionSpec("Tiệm trà chiều ngắm mưa", "tiệm trà bánh trong nhà gần đây")
                );
                case "hot", "humid" -> List.of(
                        new SuggestionSpec("Cà phê điều hòa mát lạnh", "quán cafe điều hòa mát gần đây"),
                        new SuggestionSpec("Trà trái cây giải nhiệt", "trà trái cây trà sữa gần đây"),
                        new SuggestionSpec("Kem & đồ uống lạnh", "quán kem chè giải nhiệt gần đây")
                );
                default -> List.of(
                        new SuggestionSpec("Cà phê rooftop / ngoài trời", "cafe rooftop ngoài trời gần đây"),
                        new SuggestionSpec("Cà phê view đẹp chill", "quán cafe view đẹp gần đây"),
                        new SuggestionSpec("Tiệm trà & bánh ngọt", "tiệm trà bánh chill gần đây")
                );
            };
        }

        if (category == PlaceCategory.SCENIC) {
            return switch (bucket) {
                case "rainy", "hot", "humid" -> List.of(
                        new SuggestionSpec("Bảo tàng & triển lãm trong nhà", "bảo tàng triển lãm nghệ thuật gần đây"),
                        new SuggestionSpec("Trung tâm thương mại / rạp chiếu phim", "trung tâm thương mại giải trí gần đây"),
                        new SuggestionSpec("Hiệu sách & không gian nghệ thuật", "nhà sách không gian nghệ thuật gần đây")
                );
                default -> List.of(
                        new SuggestionSpec("Công viên & đường dạo bộ", "công viên đi dạo gần đây"),
                        new SuggestionSpec("Điểm ngắm cảnh / hồ nước", "địa điểm ngắm cảnh view đẹp gần đây"),
                        new SuggestionSpec("Phố đi bộ & check-in", "địa điểm check in đẹp gần đây")
                );
            };
        }

        // No category filter: blend weather + mood
        if ("deadline".equals(normalizedMood)) {
            return List.of(
                    new SuggestionSpec("Quán cafe yên tĩnh chạy deadline", "quán cafe yên tĩnh có wifi ổ cắm gần đây"),
                    new SuggestionSpec("Coworking / thư viện cafe", "coffee workspace gần đây"),
                    new SuggestionSpec("Quán ăn nhanh gọn gần đây", "quán ăn nhanh sạch sẽ gần đây")
            );
        }
        if ("dating".equals(normalizedMood)) {
            return List.of(
                    new SuggestionSpec("Nhà hàng lãng mạn hẹn hò", "nhà hàng hẹn hò lãng mạn gần đây"),
                    new SuggestionSpec("Quán cafe chill cho cặp đôi", "quán cafe hẹn hò view đẹp gần đây"),
                    new SuggestionSpec("Điểm dạo chơi buổi tối", "địa điểm hẹn hò đẹp gần đây")
            );
        }

        return switch (bucket) {
            case "rainy" -> List.of(
                    new SuggestionSpec("Lẩu nướng nóng hổi ngày mưa", "lẩu nướng gần đây"),
                    new SuggestionSpec("Quán cafe trong nhà ấm cúng", "quán cafe ấm cúng trong nhà gần đây"),
                    new SuggestionSpec("Rạp phim & khu vui chơi trong nhà", "rạp chiếu phim trung tâm thương mại gần đây")
            );
            case "cold" -> List.of(
                    new SuggestionSpec("Lẩu / Đồ nướng ấm bụng", "lẩu nướng ngon gần đây"),
                    new SuggestionSpec("Cà phê nóng / Cà phê trứng", "quán cafe ấm cúng gần đây"),
                    new SuggestionSpec("Phở / Bún nóng đặc sản", "phở nóng ngon gần đây")
            );
            case "hot", "humid" -> List.of(
                    new SuggestionSpec("Quán cafe điều hòa mát lạnh", "quán cafe điều hòa mát gần đây"),
                    new SuggestionSpec("Trà trái cây & đồ giải nhiệt", "trà trái cây chè kem gần đây"),
                    new SuggestionSpec("Nhà hàng & điểm vui chơi trong nhà", "nhà hàng điều hòa gần đây")
            );
            default -> List.of(
                    new SuggestionSpec("Quán cafe view đẹp chill", "quán cafe view đẹp gần đây"),
                    new SuggestionSpec("Quán ăn ngon nổi bật", "quán ăn ngon gần đây"),
                    new SuggestionSpec("Công viên & điểm dạo chơi", "công viên địa điểm vui chơi gần đây")
            );
        };
    }

    private String buildGoogleMapsSearchUrl(String keyword) {
        return GOOGLE_MAPS_SEARCH_PREFIX + URLEncoder.encode(keyword, StandardCharsets.UTF_8);
    }

    private Set<UUID> buildExcludedIdSet(List<UUID> excludePlaceIds) {
        if (excludePlaceIds == null || excludePlaceIds.isEmpty()) {
            return Collections.emptySet();
        }
        Set<UUID> excluded = new HashSet<>();
        for (UUID id : excludePlaceIds) {
            if (id != null) {
                excluded.add(id);
            }
        }
        return excluded;
    }

    private String normalizeCode(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return raw.trim().toLowerCase(Locale.ROOT);
    }

    private double clamp01(double value) {
        return Math.max(0.0, Math.min(1.0, value));
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    private record ScoringPipelineResult(WeatherResponse weather, List<RecommendedPlaceDto> candidates) {
    }

    private record WeatherMatch(double score, boolean directMatch, boolean compatibleMatch) {
    }

    private record MoodMatch(double score, boolean directMatch, String labelVi) {
    }

    private record SuggestionSpec(String label, String keyword) {
    }
}
