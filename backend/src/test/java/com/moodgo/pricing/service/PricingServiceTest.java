package com.moodgo.pricing.service;

import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import com.moodgo.pricing.dto.PlacePricingSummaryResponse;
import com.moodgo.pricing.dto.PriceUpdateRequest;
import com.moodgo.pricing.entity.PlacePriceUpdate;
import com.moodgo.pricing.repository.PlacePriceUpdateRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PricingServiceTest {

    @Mock
    private PlacePriceUpdateRepository priceUpdateRepository;

    @Mock
    private PlaceSpatialRepository placeSpatialRepository;

    private Instant fixedNow;
    private PricingService pricingService;

    @BeforeEach
    void setUp() {
        fixedNow = Instant.parse("2026-10-20T10:00:00Z");
        pricingService = new PricingService(
                priceUpdateRepository,
                placeSpatialRepository,
                Clock.fixed(fixedNow, ZoneOffset.UTC)
        );
    }

    @Test
    void calculateMedianShouldHandleOddEvenAndOutlierResistantLists() {
        assertThat(pricingService.calculateMedian(List.of())).isEqualTo(0);
        assertThat(pricingService.calculateMedian(List.of(45000))).isEqualTo(45000);
        assertThat(pricingService.calculateMedian(List.of(70000, 40000, 55000))).isEqualTo(55000);
        assertThat(pricingService.calculateMedian(List.of(50000, 55000, 60000, 9999999))).isEqualTo(57500);
        assertThat(pricingService.calculateMedian(List.of(10000, 20001))).isEqualTo(15001);
    }

    @Test
    void getPricingSummaryShouldFallbackToEstimatedDefaultWhenNoCommunityUpdates() {
        UUID placeId = UUID.randomUUID();
        PlaceRow place = samplePlace(placeId, 40000, 80000, 20000, 5000);

        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null))
                .thenReturn(Optional.of(place));
        when(priceUpdateRepository.findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(eq(placeId), any(Instant.class)))
                .thenReturn(List.of());

        PlacePricingSummaryResponse summary = pricingService.getPricingSummary(placeId);

        assertThat(summary.placeId()).isEqualTo(placeId);
        assertThat(summary.tier()).isEqualTo(PricingService.TIER_ESTIMATED_DEFAULT);
        assertThat(summary.entranceFee()).isEqualTo(20000);
        assertThat(summary.parkingFee()).isEqualTo(5000);
        assertThat(summary.avgSpendPerPerson()).isEqualTo(60000);
        assertThat(summary.weekendSurcharge()).isEqualTo(0);
        assertThat(summary.estimatedTotal()).isEqualTo(85000);
        assertThat(summary.sampleCount()).isEqualTo(0);
        assertThat(summary.confirmCount()).isEqualTo(0);
        assertThat(summary.lastUpdatedAt()).isNull();
        assertThat(summary.updatedDaysAgo()).isNull();
        assertThat(summary.latestProofImageUrl()).isNull();
    }

    @Test
    void getPricingSummaryShouldReturnCommunityMedianWhenUpdatesExist() {
        UUID placeId = UUID.randomUUID();
        String proofKey = UUID.randomUUID() + ".jpg";
        PlaceRow place = samplePlace(placeId, 40000, 80000, 0, 5000);

        PlacePriceUpdate newest = PlacePriceUpdate.builder()
                .id(UUID.randomUUID())
                .placeId(placeId)
                .entranceFee(10000)
                .parkingFee(5000)
                .avgSpendPerPerson(55000)
                .weekendSurcharge(10000)
                .proofImageKey(proofKey)
                .confirmCount(3)
                .createdAt(fixedNow.minus(4, ChronoUnit.DAYS))
                .build();

        PlacePriceUpdate outlier = PlacePriceUpdate.builder()
                .id(UUID.randomUUID())
                .placeId(placeId)
                .entranceFee(10000)
                .parkingFee(10000)
                .avgSpendPerPerson(9999999)
                .weekendSurcharge(20000)
                .confirmCount(0)
                .createdAt(fixedNow.minus(10, ChronoUnit.DAYS))
                .build();

        PlacePriceUpdate older1 = PlacePriceUpdate.builder()
                .id(UUID.randomUUID())
                .placeId(placeId)
                .entranceFee(0)
                .parkingFee(5000)
                .avgSpendPerPerson(50000)
                .weekendSurcharge(0)
                .confirmCount(2)
                .createdAt(fixedNow.minus(20, ChronoUnit.DAYS))
                .build();

        PlacePriceUpdate older2 = PlacePriceUpdate.builder()
                .id(UUID.randomUUID())
                .placeId(placeId)
                .entranceFee(10000)
                .parkingFee(5000)
                .avgSpendPerPerson(60000)
                .weekendSurcharge(10000)
                .confirmCount(1)
                .createdAt(fixedNow.minus(30, ChronoUnit.DAYS))
                .build();

        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null))
                .thenReturn(Optional.of(place));
        when(priceUpdateRepository.findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(eq(placeId), any(Instant.class)))
                .thenReturn(List.of(newest, outlier, older1, older2));

        PlacePricingSummaryResponse summary = pricingService.getPricingSummary(placeId);

        assertThat(summary.tier()).isEqualTo(PricingService.TIER_COMMUNITY_MEDIAN);
        assertThat(summary.entranceFee()).isEqualTo(10000);
        assertThat(summary.parkingFee()).isEqualTo(5000);
        assertThat(summary.avgSpendPerPerson()).isEqualTo(57500);
        assertThat(summary.weekendSurcharge()).isEqualTo(10000);
        assertThat(summary.estimatedTotal()).isEqualTo(72500);
        assertThat(summary.sampleCount()).isEqualTo(4);
        assertThat(summary.confirmCount()).isEqualTo(6);
        assertThat(summary.updatedDaysAgo()).isEqualTo(4L);
        assertThat(summary.latestProofImageUrl()).isEqualTo("/api/media/" + proofKey);
    }

    @Test
    void submitPriceUpdateShouldPersistAndSyncAggregatedPricingToPlaces() {
        UUID placeId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        String proofKey = UUID.randomUUID() + ".png";
        PlaceRow place = samplePlace(placeId, 40000, 80000, 0, 5000);

        PriceUpdateRequest request = new PriceUpdateRequest(15000, 10000, 100000, 20000, proofKey);

        PlacePriceUpdate saved = PlacePriceUpdate.builder()
                .id(UUID.randomUUID())
                .placeId(placeId)
                .userId(userId)
                .entranceFee(15000)
                .parkingFee(10000)
                .avgSpendPerPerson(100000)
                .weekendSurcharge(20000)
                .proofImageKey(proofKey)
                .confirmCount(0)
                .createdAt(fixedNow)
                .build();

        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null))
                .thenReturn(Optional.of(place));
        when(priceUpdateRepository.save(any(PlacePriceUpdate.class))).thenReturn(saved);
        when(priceUpdateRepository.findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(eq(placeId), any(Instant.class)))
                .thenReturn(List.of(saved));

        PlacePricingSummaryResponse summary = pricingService.submitPriceUpdate(placeId, userId, request);

        assertThat(summary.tier()).isEqualTo(PricingService.TIER_COMMUNITY_MEDIAN);
        assertThat(summary.entranceFee()).isEqualTo(15000);
        assertThat(summary.parkingFee()).isEqualTo(10000);
        assertThat(summary.avgSpendPerPerson()).isEqualTo(100000);
        assertThat(summary.estimatedTotal()).isEqualTo(125000);
        assertThat(summary.latestProofImageUrl()).isEqualTo("/api/media/" + proofKey);

        verify(placeSpatialRepository).updateAggregatedPricing(placeId, 15000, 10000, 85000, 115000);
    }

    @Test
    void submitPriceUpdateShouldRejectInvalidProofImageKey() {
        UUID placeId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        PlaceRow place = samplePlace(placeId, 40000, 80000, 0, 5000);

        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null))
                .thenReturn(Optional.of(place));

        PriceUpdateRequest badRequest = new PriceUpdateRequest(0, 5000, 60000, 0, "../etc/passwd");

        assertThatThrownBy(() -> pricingService.submitPriceUpdate(placeId, userId, badRequest))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Mã ảnh minh chứng");

        verify(priceUpdateRepository, never()).save(any());
        verify(placeSpatialRepository, never()).updateAggregatedPricing(any(), any(int.class), any(int.class), any(int.class), any(int.class));
    }

    @Test
    void confirmLatestPriceShouldIncrementExistingRecordCount() {
        UUID placeId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        PlaceRow place = samplePlace(placeId, 40000, 80000, 0, 5000);

        PlacePriceUpdate existing = PlacePriceUpdate.builder()
                .id(UUID.randomUUID())
                .placeId(placeId)
                .entranceFee(0)
                .parkingFee(5000)
                .avgSpendPerPerson(65000)
                .weekendSurcharge(0)
                .confirmCount(2)
                .createdAt(fixedNow.minus(1, ChronoUnit.DAYS))
                .build();

        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null))
                .thenReturn(Optional.of(place));
        when(priceUpdateRepository.findTopByPlaceIdOrderByCreatedAtDesc(placeId))
                .thenReturn(Optional.of(existing));
        when(priceUpdateRepository.save(any(PlacePriceUpdate.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(priceUpdateRepository.findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(eq(placeId), any(Instant.class)))
                .thenReturn(List.of(existing));

        PlacePricingSummaryResponse summary = pricingService.confirmLatestPrice(placeId, userId);

        assertThat(existing.getConfirmCount()).isEqualTo(3);
        assertThat(summary.confirmCount()).isEqualTo(3);
        verify(priceUpdateRepository).save(existing);
    }

    @Test
    void confirmLatestPriceShouldCreateBaselineRecordWhenNoneExists() {
        UUID placeId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        PlaceRow place = samplePlace(placeId, 50000, 70000, 10000, 5000);

        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null))
                .thenReturn(Optional.of(place));
        when(priceUpdateRepository.findTopByPlaceIdOrderByCreatedAtDesc(placeId))
                .thenReturn(Optional.empty());
        when(priceUpdateRepository.save(any(PlacePriceUpdate.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(priceUpdateRepository.findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(eq(placeId), any(Instant.class)))
                .thenAnswer(inv -> List.of(
                        PlacePriceUpdate.builder()
                                .placeId(placeId)
                                .entranceFee(10000)
                                .parkingFee(5000)
                                .avgSpendPerPerson(60000)
                                .weekendSurcharge(0)
                                .confirmCount(1)
                                .createdAt(fixedNow)
                                .build()
                ));

        PlacePricingSummaryResponse summary = pricingService.confirmLatestPrice(placeId, userId);

        ArgumentCaptor<PlacePriceUpdate> captor = ArgumentCaptor.forClass(PlacePriceUpdate.class);
        verify(priceUpdateRepository).save(captor.capture());
        PlacePriceUpdate saved = captor.getValue();
        assertThat(saved.getConfirmCount()).isEqualTo(1);
        assertThat(saved.getEntranceFee()).isEqualTo(10000);
        assertThat(saved.getParkingFee()).isEqualTo(5000);
        assertThat(saved.getAvgSpendPerPerson()).isEqualTo(60000);
        assertThat(summary.tier()).isEqualTo(PricingService.TIER_COMMUNITY_MEDIAN);
        assertThat(summary.confirmCount()).isEqualTo(1);
    }

    @Test
    void getPricingSummaryShouldThrowNotFoundWhenPlaceDoesNotExist() {
        UUID missingId = UUID.randomUUID();
        when(placeSpatialRepository.findByIdWithCoordinates(missingId, null, null))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> pricingService.getPricingSummary(missingId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    private PlaceRow samplePlace(UUID id, int minPrice, int maxPrice, int entranceFee, int parkingFee) {
        return new PlaceRow(
                id,
                "Cà Phê Test",
                PlaceCategory.DRINK.name(),
                21.0285,
                105.8542,
                null,
                "12 Lý Thường Kiệt, Hoàn Kiếm",
                "Hoàn Kiếm",
                Map.of("default", Map.of("open", "08:00", "close", "22:00")),
                minPrice,
                maxPrice,
                entranceFee,
                parkingFee,
                "https://maps.google.com/?q=21.0285,105.8542",
                null,
                new BigDecimal("4.50"),
                50,
                "ACTIVE"
        );
    }
}
