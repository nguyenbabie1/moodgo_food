package com.moodgo.pricing.service;

import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.media.service.StorageService;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import com.moodgo.pricing.dto.PlacePricingSummaryResponse;
import com.moodgo.pricing.dto.PriceUpdateRequest;
import com.moodgo.pricing.entity.PlacePriceUpdate;
import com.moodgo.pricing.repository.PlacePriceUpdateRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@Service
public class PricingService {

    public static final String TIER_COMMUNITY_MEDIAN = "COMMUNITY_MEDIAN";
    public static final String TIER_ESTIMATED_DEFAULT = "ESTIMATED_DEFAULT";
    private static final long MEDIAN_WINDOW_DAYS = 180L;

    private final PlacePriceUpdateRepository priceUpdateRepository;
    private final PlaceSpatialRepository placeSpatialRepository;
    private final Clock clock;

    @Autowired
    public PricingService(
            PlacePriceUpdateRepository priceUpdateRepository,
            PlaceSpatialRepository placeSpatialRepository
    ) {
        this(priceUpdateRepository, placeSpatialRepository, Clock.systemUTC());
    }

    public PricingService(
            PlacePriceUpdateRepository priceUpdateRepository,
            PlaceSpatialRepository placeSpatialRepository,
            Clock clock
    ) {
        this.priceUpdateRepository = priceUpdateRepository;
        this.placeSpatialRepository = placeSpatialRepository;
        this.clock = clock;
    }

    public int calculateMedian(List<Integer> values) {
        if (values == null || values.isEmpty()) {
            return 0;
        }
        List<Integer> sorted = values.stream()
                .filter(Objects::nonNull)
                .sorted()
                .toList();
        if (sorted.isEmpty()) {
            return 0;
        }
        int n = sorted.size();
        if (n % 2 == 1) {
            return sorted.get(n / 2);
        }
        double avg = (sorted.get(n / 2 - 1) + (double) sorted.get(n / 2)) / 2.0;
        return (int) Math.round(avg);
    }

    @Transactional(readOnly = true)
    public PlacePricingSummaryResponse getPricingSummary(UUID placeId) {
        PlaceRow place = requireActivePlace(placeId);
        Instant now = Instant.now(clock);
        Instant since = now.minus(MEDIAN_WINDOW_DAYS, ChronoUnit.DAYS);
        List<PlacePriceUpdate> recent =
                priceUpdateRepository.findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(placeId, since);

        if (recent.isEmpty()) {
            return buildEstimatedDefaultSummary(place);
        }
        return buildCommunityMedianSummary(placeId, recent, now);
    }

    @Transactional
    public PlacePricingSummaryResponse submitPriceUpdate(UUID placeId, UUID userId, PriceUpdateRequest req) {
        requireActivePlace(placeId);
        validatePriceUpdateRequest(req);

        String cleanProofKey = normalizeProofImageKey(req.proofImageKey());
        int weekendSurcharge = req.weekendSurcharge() != null ? req.weekendSurcharge() : 0;
        Instant now = Instant.now(clock);

        PlacePriceUpdate entity = PlacePriceUpdate.builder()
                .placeId(placeId)
                .userId(userId)
                .entranceFee(req.entranceFee())
                .parkingFee(req.parkingFee())
                .avgSpendPerPerson(req.avgSpendPerPerson())
                .weekendSurcharge(weekendSurcharge)
                .proofImageKey(cleanProofKey)
                .confirmCount(0)
                .createdAt(now)
                .build();

        PlacePriceUpdate saved = priceUpdateRepository.save(entity);

        Instant since = now.minus(MEDIAN_WINDOW_DAYS, ChronoUnit.DAYS);
        List<PlacePriceUpdate> recent =
                priceUpdateRepository.findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(placeId, since);
        if (recent.isEmpty()) {
            recent = List.of(saved);
        }

        PlacePricingSummaryResponse summary = buildCommunityMedianSummary(placeId, recent, now);

        int avgPriceMin = Math.max(0, (int) Math.round(summary.avgSpendPerPerson() * 0.85));
        int avgPriceMax = Math.max(avgPriceMin, (int) Math.round(summary.avgSpendPerPerson() * 1.15));

        placeSpatialRepository.updateAggregatedPricing(
                placeId,
                summary.entranceFee(),
                summary.parkingFee(),
                avgPriceMin,
                avgPriceMax
        );

        return summary;
    }

    @Transactional
    public PlacePricingSummaryResponse confirmLatestPrice(UUID placeId, UUID userId) {
        PlaceRow place = requireActivePlace(placeId);
        Instant now = Instant.now(clock);

        Optional<PlacePriceUpdate> latestOpt = priceUpdateRepository.findTopByPlaceIdOrderByCreatedAtDesc(placeId);
        if (latestOpt.isPresent()) {
            PlacePriceUpdate latest = latestOpt.get();
            int currentCount = latest.getConfirmCount() != null ? latest.getConfirmCount() : 0;
            latest.setConfirmCount(currentCount + 1);
            priceUpdateRepository.save(latest);
        } else {
            int defaultAvgSpend = Math.max(0, Math.round((place.avgPriceMin() + place.avgPriceMax()) / 2.0f));
            PlacePriceUpdate baseline = PlacePriceUpdate.builder()
                    .placeId(placeId)
                    .userId(userId)
                    .entranceFee(place.entranceFee())
                    .parkingFee(place.parkingFee())
                    .avgSpendPerPerson(defaultAvgSpend)
                    .weekendSurcharge(0)
                    .confirmCount(1)
                    .createdAt(now)
                    .build();
            priceUpdateRepository.save(baseline);
        }

        return getPricingSummary(placeId);
    }

    private PlaceRow requireActivePlace(UUID placeId) {
        return placeSpatialRepository.findByIdWithCoordinates(placeId, null, null)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + placeId));
    }

    private void validatePriceUpdateRequest(PriceUpdateRequest req) {
        if (req == null) {
            throw new IllegalArgumentException("Dữ liệu cập nhật giá không được để trống");
        }
        if (req.entranceFee() == null || req.entranceFee() < 0) {
            throw new IllegalArgumentException("Phí vào cửa phải >= 0");
        }
        if (req.parkingFee() == null || req.parkingFee() < 0) {
            throw new IllegalArgumentException("Phí gửi xe phải >= 0");
        }
        if (req.avgSpendPerPerson() == null || req.avgSpendPerPerson() <= 0) {
            throw new IllegalArgumentException("Chi phí trung bình/người phải lớn hơn 0");
        }
        if (req.weekendSurcharge() != null && req.weekendSurcharge() < 0) {
            throw new IllegalArgumentException("Phụ thu cuối tuần phải >= 0");
        }
        if (req.proofImageKey() != null && !req.proofImageKey().isBlank()) {
            String trimmed = req.proofImageKey().trim();
            if (!StorageService.isValidObjectKey(trimmed)) {
                throw new IllegalArgumentException("Mã ảnh minh chứng không hợp lệ");
            }
        }
    }

    private String normalizeProofImageKey(String proofImageKey) {
        if (proofImageKey == null || proofImageKey.isBlank()) {
            return null;
        }
        return proofImageKey.trim();
    }

    private PlacePricingSummaryResponse buildCommunityMedianSummary(
            UUID placeId,
            List<PlacePriceUpdate> recent,
            Instant now
    ) {
        int entranceFee = calculateMedian(recent.stream().map(PlacePriceUpdate::getEntranceFee).toList());
        int parkingFee = calculateMedian(recent.stream().map(PlacePriceUpdate::getParkingFee).toList());
        int avgSpend = calculateMedian(recent.stream().map(PlacePriceUpdate::getAvgSpendPerPerson).toList());
        int weekendSurcharge = calculateMedian(recent.stream().map(PlacePriceUpdate::getWeekendSurcharge).toList());
        int estimatedTotal = entranceFee + parkingFee + avgSpend;

        int totalConfirms = recent.stream()
                .mapToInt(u -> u.getConfirmCount() != null ? u.getConfirmCount() : 0)
                .sum();

        Instant lastUpdatedAt = recent.get(0).getCreatedAt();
        Long updatedDaysAgo = lastUpdatedAt != null
                ? Math.max(0L, ChronoUnit.DAYS.between(lastUpdatedAt, now))
                : 0L;

        String latestProofImageUrl = recent.stream()
                .map(PlacePriceUpdate::getProofImageKey)
                .filter(k -> k != null && !k.isBlank())
                .findFirst()
                .map(k -> "/api/media/" + k)
                .orElse(null);

        return new PlacePricingSummaryResponse(
                placeId,
                TIER_COMMUNITY_MEDIAN,
                entranceFee,
                parkingFee,
                avgSpend,
                weekendSurcharge,
                estimatedTotal,
                recent.size(),
                totalConfirms,
                lastUpdatedAt,
                updatedDaysAgo,
                latestProofImageUrl
        );
    }

    private PlacePricingSummaryResponse buildEstimatedDefaultSummary(PlaceRow place) {
        int entranceFee = place.entranceFee();
        int parkingFee = place.parkingFee();
        int avgSpend = Math.round((place.avgPriceMin() + place.avgPriceMax()) / 2.0f);
        int estimatedTotal = entranceFee + parkingFee + avgSpend;

        return new PlacePricingSummaryResponse(
                place.id(),
                TIER_ESTIMATED_DEFAULT,
                entranceFee,
                parkingFee,
                avgSpend,
                0,
                estimatedTotal,
                0,
                0,
                null,
                null,
                null
        );
    }
}
