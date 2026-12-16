package com.moodgo.dayplan.service;

import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.dayplan.dto.DayPlanDraftResponse;
import com.moodgo.dayplan.dto.DayPlanGenerateRequest;
import com.moodgo.dayplan.dto.DayPlanItemResponse;
import com.moodgo.dayplan.dto.DayPlanPlacePriceResponse;
import com.moodgo.dayplan.dto.DayPlanPlaceResponse;
import com.moodgo.dayplan.dto.DayPlanSwapPreviewRequest;
import com.moodgo.dayplan.entity.DayPlanTimeSlot;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import com.moodgo.pricing.entity.PlacePriceUpdate;
import com.moodgo.pricing.repository.PlacePriceUpdateRepository;
import com.moodgo.pricing.service.PricingService;
import com.moodgo.weather.dto.WeatherResponse;
import com.moodgo.weather.service.WeatherService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class DayPlanGeneratorService {

    public static final String NO_SWAP_CANDIDATE_MESSAGE =
            "Đã hết quán phù hợp khác trong bán kính này. Hãy thử tăng bán kính tìm kiếm.";

    private static final int CANDIDATE_FETCH_LIMIT = 150;
    private static final double MIN_GENERATION_RADIUS_KM = 5.0;
    private static final double EXPANDED_GENERATION_RADIUS_KM = 15.0;
    private static final long MEDIAN_WINDOW_DAYS = 180L;
    private static final double EARTH_RADIUS_KM = 6371.0;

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

    private final PlaceSpatialRepository placeSpatialRepository;
    private final PlacePriceUpdateRepository placePriceUpdateRepository;
    private final WeatherService weatherService;
    private final Clock clock;

    @Autowired
    public DayPlanGeneratorService(
            PlaceSpatialRepository placeSpatialRepository,
            PlacePriceUpdateRepository placePriceUpdateRepository,
            WeatherService weatherService
    ) {
        this(placeSpatialRepository, placePriceUpdateRepository, weatherService, Clock.systemUTC());
    }

    public DayPlanGeneratorService(
            PlaceSpatialRepository placeSpatialRepository,
            PlacePriceUpdateRepository placePriceUpdateRepository,
            WeatherService weatherService,
            Clock clock
    ) {
        this.placeSpatialRepository = placeSpatialRepository;
        this.placePriceUpdateRepository = placePriceUpdateRepository;
        this.weatherService = weatherService;
        this.clock = clock;
    }

    public DayPlanDraftResponse generateDraft(DayPlanGenerateRequest req) {
        int stopsCount = req.resolvedStopsCount();
        double requestedRadiusKm = req.resolvedRadiusKm();
        String normalizedMood = req.normalizedMood();
        int totalBudget = req.totalBudget();

        WeatherResponse weather = weatherService.getCurrentWeather(req.lat(), req.lng());
        String weatherBucket = normalizeCode(weather != null ? weather.weatherBucket() : "cool");

        double fetchRadiusKm = Math.max(requestedRadiusKm, MIN_GENERATION_RADIUS_KM);
        List<PlaceRow> candidates = placeSpatialRepository.findNearby(
                req.lat(), req.lng(), fetchRadiusKm * 1000.0, null, null, CANDIDATE_FETCH_LIMIT
        );
        if (candidates.size() < stopsCount && fetchRadiusKm < EXPANDED_GENERATION_RADIUS_KM) {
            fetchRadiusKm = EXPANDED_GENERATION_RADIUS_KM;
            candidates = placeSpatialRepository.findNearby(
                    req.lat(), req.lng(), fetchRadiusKm * 1000.0, null, null, CANDIDATE_FETCH_LIMIT
            );
        }

        if (candidates.isEmpty()) {
            throw new ResourceNotFoundException("Chưa có đủ địa điểm MoodGo trong khu vực này để tạo lịch trình.");
        }

        List<UUID> candidateIds = candidates.stream().map(PlaceRow::id).toList();
        Map<UUID, List<PlaceTagDto>> tagsByPlaceId = placeSpatialRepository.findTagsByPlaceIds(candidateIds);
        Map<UUID, ResolvedPricing> pricingByPlaceId = resolvePricingForPlaces(candidates);

        List<SlotSpec> slotSpecs = buildSlotSpecs(stopsCount, totalBudget);
        Set<UUID> usedPlaceIds = new HashSet<>();
        List<DayPlanItemResponse> items = new ArrayList<>(slotSpecs.size());

        double anchorLat = req.lat();
        double anchorLng = req.lng();
        double totalDistanceKm = 0.0;
        int estimatedTotal = 0;

        for (int i = 0; i < slotSpecs.size(); i++) {
            SlotSpec spec = slotSpecs.get(i);
            int slotOrder = i + 1;
            boolean isFirstStop = slotOrder == 1;

            ScoredCandidate best = selectBestCandidate(
                    candidates,
                    usedPlaceIds,
                    tagsByPlaceId,
                    pricingByPlaceId,
                    spec,
                    anchorLat,
                    anchorLng,
                    weatherBucket,
                    normalizedMood,
                    requestedRadiusKm,
                    isFirstStop
            );

            if (best == null) {
                break;
            }

            usedPlaceIds.add(best.place().id());
            double legDistanceKm = round2(best.distanceKm());
            totalDistanceKm = round2(totalDistanceKm + legDistanceKm);
            estimatedTotal += best.pricing().estimatedCost();

            items.add(toItemResponse(
                    null,
                    slotOrder,
                    spec.timeSlot(),
                    spec.budgetCap(),
                    best.pricing(),
                    legDistanceKm,
                    best.reason(),
                    best.place()
            ));

            anchorLat = best.place().latitude();
            anchorLng = best.place().longitude();
        }

        if (items.isEmpty()) {
            throw new ResourceNotFoundException("Chưa có đủ địa điểm MoodGo trong khu vực này để tạo lịch trình.");
        }

        boolean overBudget = estimatedTotal > totalBudget;
        int overBudgetAmount = overBudget ? estimatedTotal - totalBudget : 0;
        int remainingBudget = overBudget ? 0 : totalBudget - estimatedTotal;
        String title = buildDefaultTitle(items.size(), totalBudget, normalizedMood);

        return new DayPlanDraftResponse(
                title,
                totalBudget,
                estimatedTotal,
                remainingBudget,
                overBudget,
                overBudgetAmount,
                totalDistanceKm,
                weatherBucket,
                normalizedMood,
                requestedRadiusKm,
                items
        );
    }

    public DayPlanItemResponse previewSwap(DayPlanSwapPreviewRequest req) {
        return findReplacementItem(
                req.anchorLat(),
                req.anchorLng(),
                req.timeSlot(),
                req.budgetCap(),
                req.normalizedMood(),
                req.resolvedRadiusKm(),
                req.excludePlaceIds(),
                1
        );
    }

    public DayPlanItemResponse findReplacementItem(
            double anchorLat,
            double anchorLng,
            DayPlanTimeSlot timeSlot,
            int budgetCap,
            String mood,
            double radiusKm,
            Collection<UUID> excludePlaceIds,
            int slotOrder
    ) {
        String normalizedMood = DayPlanGenerateRequest.normalizeMoodAlias(mood);
        double effectiveRadiusKm = Math.max(1.0, Math.min(radiusKm, 20.0));
        WeatherResponse weather = weatherService.getCurrentWeather(anchorLat, anchorLng);
        String weatherBucket = normalizeCode(weather != null ? weather.weatherBucket() : "cool");

        List<PlaceRow> candidates = placeSpatialRepository.findNearby(
                anchorLat, anchorLng, effectiveRadiusKm * 1000.0, null, null, CANDIDATE_FETCH_LIMIT
        );

        Set<UUID> excluded = new HashSet<>();
        if (excludePlaceIds != null) {
            for (UUID id : excludePlaceIds) {
                if (id != null) {
                    excluded.add(id);
                }
            }
        }

        List<PlaceRow> available = candidates.stream()
                .filter(Objects::nonNull)
                .filter(p -> p.id() != null && !excluded.contains(p.id()))
                .toList();

        if (available.isEmpty()) {
            throw new ResourceNotFoundException(NO_SWAP_CANDIDATE_MESSAGE);
        }

        List<UUID> availableIds = available.stream().map(PlaceRow::id).toList();
        Map<UUID, List<PlaceTagDto>> tagsByPlaceId = placeSpatialRepository.findTagsByPlaceIds(availableIds);
        Map<UUID, ResolvedPricing> pricingByPlaceId = resolvePricingForPlaces(available);

        SlotSpec spec = new SlotSpec(timeSlot, budgetCap, allowedCategoriesFor(timeSlot));
        ScoredCandidate best = selectBestCandidate(
                available,
                Collections.emptySet(),
                tagsByPlaceId,
                pricingByPlaceId,
                spec,
                anchorLat,
                anchorLng,
                weatherBucket,
                normalizedMood,
                effectiveRadiusKm,
                slotOrder <= 1
        );

        if (best == null) {
            throw new ResourceNotFoundException(NO_SWAP_CANDIDATE_MESSAGE);
        }

        return toItemResponse(
                null,
                Math.max(1, slotOrder),
                timeSlot,
                budgetCap,
                best.pricing(),
                round2(best.distanceKm()),
                best.reason(),
                best.place()
        );
    }

    public Map<UUID, ResolvedPricing> resolvePricingForPlaces(List<PlaceRow> places) {
        if (places == null || places.isEmpty()) {
            return Collections.emptyMap();
        }
        List<UUID> placeIds = places.stream().map(PlaceRow::id).distinct().toList();
        Instant since = Instant.now(clock).minus(MEDIAN_WINDOW_DAYS, ChronoUnit.DAYS);
        List<PlacePriceUpdate> recentUpdates =
                placePriceUpdateRepository.findByPlaceIdInAndCreatedAtAfterOrderByCreatedAtDesc(placeIds, since);

        Map<UUID, List<PlacePriceUpdate>> updatesByPlaceId = new HashMap<>();
        if (recentUpdates != null) {
            for (PlacePriceUpdate update : recentUpdates) {
                updatesByPlaceId.computeIfAbsent(update.getPlaceId(), k -> new ArrayList<>()).add(update);
            }
        }

        Map<UUID, ResolvedPricing> result = new HashMap<>(places.size());
        for (PlaceRow place : places) {
            List<PlacePriceUpdate> updates = updatesByPlaceId.get(place.id());
            if (updates != null && !updates.isEmpty()) {
                int entryFee = calculateMedian(updates.stream().map(PlacePriceUpdate::getEntranceFee).toList());
                int parkingFee = calculateMedian(updates.stream().map(PlacePriceUpdate::getParkingFee).toList());
                int avgPrice = calculateMedian(updates.stream().map(PlacePriceUpdate::getAvgSpendPerPerson).toList());
                int weekendSurcharge = calculateMedian(updates.stream().map(PlacePriceUpdate::getWeekendSurcharge).toList());
                int estimatedCost = Math.max(0, entryFee + parkingFee + avgPrice);
                result.put(place.id(), new ResolvedPricing(
                        entryFee,
                        parkingFee,
                        avgPrice,
                        weekendSurcharge,
                        estimatedCost,
                        PricingService.TIER_COMMUNITY_MEDIAN
                ));
            } else {
                int entryFee = Math.max(0, place.entranceFee());
                int parkingFee = Math.max(0, place.parkingFee());
                int avgPrice = Math.max(0, Math.round((place.avgPriceMin() + place.avgPriceMax()) / 2.0f));
                int estimatedCost = Math.max(0, entryFee + parkingFee + avgPrice);
                result.put(place.id(), new ResolvedPricing(
                        entryFee,
                        parkingFee,
                        avgPrice,
                        0,
                        estimatedCost,
                        PricingService.TIER_ESTIMATED_DEFAULT
                ));
            }
        }
        return result;
    }

    public static List<SlotSpec> buildSlotSpecs(int stopsCount, int totalBudget) {
        if (stopsCount == 3) {
            int morningCap = (int) Math.round(totalBudget * 0.25);
            int lunchCap = (int) Math.round(totalBudget * 0.40);
            int afternoonCap = Math.max(0, totalBudget - morningCap - lunchCap);
            return List.of(
                    new SlotSpec(DayPlanTimeSlot.MORNING, morningCap, allowedCategoriesFor(DayPlanTimeSlot.MORNING)),
                    new SlotSpec(DayPlanTimeSlot.LUNCH, lunchCap, allowedCategoriesFor(DayPlanTimeSlot.LUNCH)),
                    new SlotSpec(DayPlanTimeSlot.AFTERNOON, afternoonCap, allowedCategoriesFor(DayPlanTimeSlot.AFTERNOON))
            );
        }

        int morningCap = (int) Math.round(totalBudget * 0.20);
        int lunchCap = (int) Math.round(totalBudget * 0.30);
        int afternoonCap = (int) Math.round(totalBudget * 0.20);
        int eveningCap = Math.max(0, totalBudget - morningCap - lunchCap - afternoonCap);
        return List.of(
                new SlotSpec(DayPlanTimeSlot.MORNING, morningCap, allowedCategoriesFor(DayPlanTimeSlot.MORNING)),
                new SlotSpec(DayPlanTimeSlot.LUNCH, lunchCap, allowedCategoriesFor(DayPlanTimeSlot.LUNCH)),
                new SlotSpec(DayPlanTimeSlot.AFTERNOON, afternoonCap, allowedCategoriesFor(DayPlanTimeSlot.AFTERNOON)),
                new SlotSpec(DayPlanTimeSlot.EVENING, eveningCap, allowedCategoriesFor(DayPlanTimeSlot.EVENING))
        );
    }

    public static int resolveSlotBudgetCap(int totalBudget, int stopsCount, DayPlanTimeSlot timeSlot) {
        int normalizedStops = stopsCount <= 3 ? 3 : 4;
        for (SlotSpec spec : buildSlotSpecs(normalizedStops, totalBudget)) {
            if (spec.timeSlot() == timeSlot) {
                return spec.budgetCap();
            }
        }
        return switch (timeSlot) {
            case MORNING -> (int) Math.round(totalBudget * 0.20);
            case LUNCH -> (int) Math.round(totalBudget * 0.30);
            case AFTERNOON -> (int) Math.round(totalBudget * 0.20);
            case EVENING -> (int) Math.round(totalBudget * 0.30);
        };
    }

    public static Set<PlaceCategory> allowedCategoriesFor(DayPlanTimeSlot timeSlot) {
        return switch (timeSlot) {
            case MORNING -> Set.of(PlaceCategory.FOOD, PlaceCategory.DRINK);
            case LUNCH -> Set.of(PlaceCategory.FOOD);
            case AFTERNOON -> Set.of(PlaceCategory.DRINK, PlaceCategory.SCENIC);
            case EVENING -> Set.of(PlaceCategory.FOOD, PlaceCategory.DRINK);
        };
    }

    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double sinLat = Math.sin(dLat / 2.0);
        double sinLng = Math.sin(dLng / 2.0);
        double a = sinLat * sinLat
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * sinLng * sinLng;
        double c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
        return EARTH_RADIUS_KM * c;
    }

    public static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    public static DayPlanItemResponse toItemResponse(
            UUID itemId,
            int slotOrder,
            DayPlanTimeSlot timeSlot,
            int budgetCap,
            ResolvedPricing pricing,
            double legDistanceKm,
            String reason,
            PlaceRow place
    ) {
        DayPlanPlacePriceResponse priceDto = new DayPlanPlacePriceResponse(
                pricing.entryFee(),
                pricing.parkingFee(),
                pricing.avgPrice(),
                pricing.weekendSurcharge()
        );
        DayPlanPlaceResponse placeDto = new DayPlanPlaceResponse(
                place.id(),
                place.name(),
                place.category(),
                place.address(),
                place.latitude(),
                place.longitude(),
                place.avgRating(),
                resolveCoverImageUrl(place.coverImageKey()),
                place.googleMapsUrl(),
                place.openHoursJson() != null ? place.openHoursJson() : Collections.emptyMap(),
                priceDto
        );
        return new DayPlanItemResponse(
                itemId,
                slotOrder,
                timeSlot,
                timeSlot.getLabelVi(),
                budgetCap,
                pricing.estimatedCost(),
                pricing.priceSource(),
                round2(legDistanceKm),
                reason,
                placeDto
        );
    }

    public static String resolveCoverImageUrl(String coverImageKey) {
        if (coverImageKey == null || coverImageKey.isBlank()) {
            return null;
        }
        String trimmed = coverImageKey.trim();
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/api/media/")) {
            return trimmed;
        }
        return "/api/media/" + trimmed;
    }

    private ScoredCandidate selectBestCandidate(
            List<PlaceRow> candidates,
            Set<UUID> usedPlaceIds,
            Map<UUID, List<PlaceTagDto>> tagsByPlaceId,
            Map<UUID, ResolvedPricing> pricingByPlaceId,
            SlotSpec spec,
            double anchorLat,
            double anchorLng,
            String weatherBucket,
            String normalizedMood,
            double radiusKm,
            boolean isFirstStop
    ) {
        List<PlaceRow> unused = candidates.stream()
                .filter(p -> p.id() != null && !usedPlaceIds.contains(p.id()))
                .toList();
        if (unused.isEmpty()) {
            return null;
        }

        // Tier 1: matching category AND within budget cap
        List<PlaceRow> tier1 = unused.stream()
                .filter(p -> matchesCategory(p, spec.allowedCategories()))
                .filter(p -> pricingOf(p, pricingByPlaceId).estimatedCost() <= spec.budgetCap())
                .toList();

        // Tier 2: matching category, relax budget cap gracefully
        List<PlaceRow> pool;
        if (!tier1.isEmpty()) {
            pool = tier1;
        } else {
            List<PlaceRow> tier2 = unused.stream()
                    .filter(p -> matchesCategory(p, spec.allowedCategories()))
                    .toList();
            if (!tier2.isEmpty()) {
                pool = tier2;
            } else {
                // Tier 3: any category within budget cap
                List<PlaceRow> tier3 = unused.stream()
                        .filter(p -> pricingOf(p, pricingByPlaceId).estimatedCost() <= spec.budgetCap())
                        .toList();
                // Tier 4: any remaining unused candidate
                pool = !tier3.isEmpty() ? tier3 : unused;
            }
        }

        return pool.stream()
                .map(place -> scoreCandidate(
                        place,
                        tagsByPlaceId.getOrDefault(place.id(), Collections.emptyList()),
                        pricingOf(place, pricingByPlaceId),
                        spec,
                        anchorLat,
                        anchorLng,
                        weatherBucket,
                        normalizedMood,
                        radiusKm,
                        isFirstStop
                ))
                .max(Comparator
                        .comparingDouble(ScoredCandidate::score)
                        .thenComparingDouble(c -> -c.distanceKm())
                        .thenComparingDouble(c -> c.place().avgRating() != null ? c.place().avgRating().doubleValue() : 0.0)
                        .thenComparingInt(c -> -c.pricing().estimatedCost()))
                .orElse(null);
    }

    private ScoredCandidate scoreCandidate(
            PlaceRow place,
            List<PlaceTagDto> tags,
            ResolvedPricing pricing,
            SlotSpec spec,
            double anchorLat,
            double anchorLng,
            String weatherBucket,
            String normalizedMood,
            double radiusKm,
            boolean isFirstStop
    ) {
        double distanceKm = haversineKm(anchorLat, anchorLng, place.latitude(), place.longitude());
        WeatherMatch weatherMatch = computeWeatherScore(tags, weatherBucket);
        MoodMatch moodMatch = computeMoodScore(tags, normalizedMood);
        double budgetFitScore = computeBudgetFitScore(pricing.estimatedCost(), spec.budgetCap());
        double ratingScore = place.avgRating() != null ? clamp01(place.avgRating().doubleValue() / 5.0) : 0.0;

        double effectiveDistanceRadius = isFirstStop
                ? Math.max(radiusKm, 1.0)
                : Math.max(Math.min(radiusKm, 4.0), 1.5);
        double distanceScore = clamp01(1.0 - (distanceKm / effectiveDistanceRadius));

        double totalScore = isFirstStop
                ? 0.25 * weatherMatch.score()
                + 0.25 * moodMatch.score()
                + 0.20 * budgetFitScore
                + 0.15 * ratingScore
                + 0.15 * distanceScore
                : 0.20 * weatherMatch.score()
                + 0.20 * moodMatch.score()
                + 0.20 * budgetFitScore
                + 0.10 * ratingScore
                + 0.30 * distanceScore;

        String reason = buildReason(
                place,
                pricing,
                spec,
                distanceKm,
                isFirstStop,
                weatherBucket,
                weatherMatch,
                normalizedMood,
                moodMatch
        );

        return new ScoredCandidate(place, pricing, distanceKm, totalScore, reason);
    }

    private double computeBudgetFitScore(int estimatedCost, int budgetCap) {
        if (budgetCap <= 0) {
            return estimatedCost == 0 ? 1.0 : 0.3;
        }
        if (estimatedCost <= budgetCap) {
            double ratio = (double) estimatedCost / budgetCap;
            return clamp01(0.75 + 0.25 * ratio);
        }
        double overrunRatio = (double) (estimatedCost - budgetCap) / budgetCap;
        return clamp01(0.45 - 0.45 * overrunRatio);
    }

    private WeatherMatch computeWeatherScore(List<PlaceTagDto> tags, String weatherBucket) {
        if (weatherBucket == null) {
            return new WeatherMatch(0.40, false, false);
        }
        for (PlaceTagDto tag : tags) {
            if ("WEATHER".equalsIgnoreCase(tag.groupType())
                    && weatherBucket.equalsIgnoreCase(normalizeCode(tag.code()))) {
                double weight = tag.weight() != null ? clamp01(tag.weight().doubleValue()) : 1.0;
                return new WeatherMatch(weight, true, false);
            }
        }
        if (INDOOR_FRIENDLY_BUCKETS.contains(weatherBucket) && hasFeatureTag(tags, Set.of("indoor"))) {
            return new WeatherMatch(0.65, false, true);
        }
        if (OUTDOOR_FRIENDLY_BUCKETS.contains(weatherBucket) && hasFeatureTag(tags, OUTDOOR_FEATURE_TAGS)) {
            return new WeatherMatch(0.65, false, true);
        }
        return new WeatherMatch(0.40, false, false);
    }

    private MoodMatch computeMoodScore(List<PlaceTagDto> tags, String normalizedMood) {
        if (normalizedMood == null) {
            return new MoodMatch(0.70, false, null);
        }
        for (PlaceTagDto tag : tags) {
            if ("MOOD".equalsIgnoreCase(tag.groupType())
                    && normalizedMood.equalsIgnoreCase(normalizeCode(tag.code()))) {
                double weight = tag.weight() != null ? clamp01(tag.weight().doubleValue()) : 1.0;
                return new MoodMatch(weight, true, tag.labelVi());
            }
        }
        return new MoodMatch(0.35, false, null);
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
            PlaceRow place,
            ResolvedPricing pricing,
            SlotSpec spec,
            double distanceKm,
            boolean isFirstStop,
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

        StringBuilder sb = new StringBuilder();
        if (weatherGood && moodGood) {
            sb.append("Hợp ").append(weatherLabel).append(" & ").append(moodLabel);
        } else if (weatherGood) {
            sb.append("Hợp ").append(weatherLabel);
        } else if (moodGood) {
            sb.append("Hợp tâm trạng ").append(moodLabel);
        } else if (pricing.estimatedCost() <= spec.budgetCap()) {
            sb.append("Vừa ngân sách ").append(spec.timeSlot().getLabelVi().toLowerCase(Locale.ROOT));
        } else {
            sb.append("Gợi ý nổi bật cho ").append(spec.timeSlot().getLabelVi().toLowerCase(Locale.ROOT));
        }

        if (isFirstStop) {
            sb.append(String.format(Locale.US, " · Cách bạn %.1f km", distanceKm));
        } else {
            sb.append(String.format(Locale.US, " · Cách điểm trước %.1f km", distanceKm));
        }

        if (pricing.estimatedCost() > spec.budgetCap()) {
            sb.append(" · Nhỉnh ngân sách nhẹ");
        }
        return sb.toString();
    }

    private String buildDefaultTitle(int stopsCount, int totalBudget, String normalizedMood) {
        String budgetLabel = formatBudgetCompact(totalBudget);
        if (normalizedMood != null && MOOD_LABEL_VI.containsKey(normalizedMood)) {
            return String.format("Lịch trình %s · %d điểm · %s", MOOD_LABEL_VI.get(normalizedMood), stopsCount, budgetLabel);
        }
        return String.format("Lịch trình Hà Nội · %d điểm · %s", stopsCount, budgetLabel);
    }

    private String formatBudgetCompact(int budget) {
        if (budget >= 1_000_000) {
            double millions = budget / 1_000_000.0;
            if (Math.abs(millions - Math.rint(millions)) < 0.01) {
                return String.format(Locale.US, "%.0ftr", millions);
            }
            return String.format(Locale.US, "%.1ftr", millions);
        }
        return (budget / 1000) + "k";
    }

    private boolean matchesCategory(PlaceRow place, Set<PlaceCategory> allowed) {
        if (place.category() == null) {
            return false;
        }
        try {
            return allowed.contains(PlaceCategory.valueOf(place.category().toUpperCase(Locale.ROOT)));
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private ResolvedPricing pricingOf(PlaceRow place, Map<UUID, ResolvedPricing> pricingByPlaceId) {
        ResolvedPricing pricing = pricingByPlaceId.get(place.id());
        if (pricing != null) {
            return pricing;
        }
        int avgPrice = Math.max(0, Math.round((place.avgPriceMin() + place.avgPriceMax()) / 2.0f));
        int total = Math.max(0, place.entranceFee() + place.parkingFee() + avgPrice);
        return new ResolvedPricing(
                Math.max(0, place.entranceFee()),
                Math.max(0, place.parkingFee()),
                avgPrice,
                0,
                total,
                PricingService.TIER_ESTIMATED_DEFAULT
        );
    }

    private int calculateMedian(List<Integer> values) {
        if (values == null || values.isEmpty()) {
            return 0;
        }
        List<Integer> sorted = values.stream().filter(Objects::nonNull).sorted().toList();
        if (sorted.isEmpty()) {
            return 0;
        }
        int n = sorted.size();
        if (n % 2 == 1) {
            return sorted.get(n / 2);
        }
        return (int) Math.round((sorted.get(n / 2 - 1) + (double) sorted.get(n / 2)) / 2.0);
    }

    private String resolveMoodLabel(String normalizedMood, String tagLabelVi) {
        if (normalizedMood == null) {
            return "";
        }
        String mapped = MOOD_LABEL_VI.get(normalizedMood);
        if (mapped != null) {
            return mapped;
        }
        return (tagLabelVi != null && !tagLabelVi.isBlank()) ? tagLabelVi : normalizedMood;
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

    public record SlotSpec(DayPlanTimeSlot timeSlot, int budgetCap, Set<PlaceCategory> allowedCategories) {
    }

    public record ResolvedPricing(
            int entryFee,
            int parkingFee,
            int avgPrice,
            int weekendSurcharge,
            int estimatedCost,
            String priceSource
    ) {
    }

    private record ScoredCandidate(
            PlaceRow place,
            ResolvedPricing pricing,
            double distanceKm,
            double score,
            String reason
    ) {
    }

    private record WeatherMatch(double score, boolean directMatch, boolean compatibleMatch) {
    }

    private record MoodMatch(double score, boolean directMatch, String labelVi) {
    }
}
