package com.moodgo.places.service;

import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.places.dto.PlaceSummaryResponse;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.dto.PlaceUpsertRequest;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.entity.PlaceStatus;
import com.moodgo.places.repository.ContextTagRepository;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlaceServiceTest {

    @Mock
    private PlaceSpatialRepository placeSpatialRepository;

    @Mock
    private ContextTagRepository contextTagRepository;

    private PlaceService placeService;

    @BeforeEach
    void setUp() {
        // 2026-10-15 23:30 Hanoi time (Thursday late evening)
        Instant fixedInstant = ZonedDateTime.of(2026, 10, 15, 23, 30, 0, 0, PlaceService.HANOI_ZONE).toInstant();
        Clock fixedClock = Clock.fixed(fixedInstant, PlaceService.HANOI_ZONE);
        placeService = new PlaceService(placeSpatialRepository, contextTagRepository, fixedClock);
    }

    @Test
    void findNearbyShouldLoadBatchTagsAndRoundDistance() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        PlaceRow row1 = samplePlaceRow(id1, "Cà Phê Giảng", 1.236, Map.of("default", Map.of("open", "07:00", "close", "22:00")));
        PlaceRow row2 = samplePlaceRow(id2, "Phở Thìn", 0.454, Map.of("default", Map.of("open", "06:00", "close", "21:00")));

        List<PlaceTagDto> tags1 = List.of(
                new PlaceTagDto("MOOD_CHILL", "MOOD", "Chill thư giãn", BigDecimal.ONE),
                new PlaceTagDto("WEATHER_RAINY", "WEATHER", "Hợp ngày mưa", BigDecimal.ONE)
        );

        when(placeSpatialRepository.findNearby(21.0285, 105.8542, 3000.0, null, null, 20))
                .thenReturn(List.of(row1, row2));
        when(placeSpatialRepository.findTagsByPlaceIds(List.of(id1, id2)))
                .thenReturn(Map.of(id1, tags1));

        List<PlaceSummaryResponse> results = placeService.findNearby(21.0285, 105.8542, 3.0, null, null, false, 20);

        assertThat(results).hasSize(2);
        assertThat(results.get(0).id()).isEqualTo(id1);
        assertThat(results.get(0).distanceKm()).isEqualTo(1.24);
        assertThat(results.get(0).tags()).hasSize(2);
        assertThat(results.get(1).id()).isEqualTo(id2);
        assertThat(results.get(1).distanceKm()).isEqualTo(0.45);
        assertThat(results.get(1).tags()).isEmpty();

        verify(placeSpatialRepository).findTagsByPlaceIds(List.of(id1, id2));
    }

    @Test
    void findNearbyWithOpenNowShouldKeepOvernightAnd24hVenuesAndFilterClosedOnes() {
        UUID closedCafeId = UUID.randomUUID();
        UUID overnightBarId = UUID.randomUUID();
        UUID open24hId = UUID.randomUUID();

        PlaceRow closedCafe = samplePlaceRow(closedCafeId, "Quán Đóng Sớm", 0.5,
                Map.of("default", Map.of("open", "08:00", "close", "22:00")));
        PlaceRow overnightBar = samplePlaceRow(overnightBarId, "Speakeasy Đêm", 0.8,
                Map.of("default", Map.of("open", "18:00", "close", "02:00")));
        PlaceRow open24h = samplePlaceRow(open24hId, "Phở Đêm 24h", 1.1,
                Map.of("default", Map.of("open", "00:00", "close", "24:00")));

        when(placeSpatialRepository.findNearby(21.0285, 105.8542, 3000.0, null, null, 30))
                .thenReturn(List.of(closedCafe, overnightBar, open24h));
        when(placeSpatialRepository.findTagsByPlaceIds(List.of(overnightBarId, open24hId)))
                .thenReturn(Map.of());

        List<PlaceSummaryResponse> results = placeService.findNearby(21.0285, 105.8542, 3.0, null, null, true, 10);

        assertThat(results)
                .extracting(PlaceSummaryResponse::id)
                .containsExactly(overnightBarId, open24hId);
        assertThat(results).allMatch(PlaceSummaryResponse::openNow);

        verify(placeSpatialRepository).findTagsByPlaceIds(List.of(overnightBarId, open24hId));
    }

    @Test
    void isOpenAtShouldCorrectlyEvaluateOvernightSchedulesAcrossMidnight() {
        Map<String, Object> overnightHours = Map.of(
                "default", Map.of("open", "18:00", "close", "02:00")
        );

        ZonedDateTime beforeOpen = ZonedDateTime.of(2026, 10, 15, 17, 59, 0, 0, PlaceService.HANOI_ZONE);
        ZonedDateTime atOpen = ZonedDateTime.of(2026, 10, 15, 18, 0, 0, 0, PlaceService.HANOI_ZONE);
        ZonedDateTime lateNight = ZonedDateTime.of(2026, 10, 15, 23, 45, 0, 0, PlaceService.HANOI_ZONE);
        ZonedDateTime afterMidnight = ZonedDateTime.of(2026, 10, 16, 1, 30, 0, 0, PlaceService.HANOI_ZONE);
        ZonedDateTime atClose = ZonedDateTime.of(2026, 10, 16, 2, 0, 0, 0, PlaceService.HANOI_ZONE);
        ZonedDateTime morning = ZonedDateTime.of(2026, 10, 16, 10, 0, 0, 0, PlaceService.HANOI_ZONE);

        assertThat(placeService.isOpenAt(overnightHours, beforeOpen)).isFalse();
        assertThat(placeService.isOpenAt(overnightHours, atOpen)).isTrue();
        assertThat(placeService.isOpenAt(overnightHours, lateNight)).isTrue();
        assertThat(placeService.isOpenAt(overnightHours, afterMidnight)).isTrue();
        assertThat(placeService.isOpenAt(overnightHours, atClose)).isFalse();
        assertThat(placeService.isOpenAt(overnightHours, morning)).isFalse();
    }

    @Test
    void getByIdShouldThrowResourceNotFoundWhenMissing() {
        UUID missingId = UUID.randomUUID();
        when(placeSpatialRepository.findByIdWithCoordinates(missingId, 21.0285, 105.8542))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> placeService.getById(missingId, 21.0285, 105.8542))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining(missingId.toString());
    }

    @Test
    void updateAndDeletePlaceShouldThrowResourceNotFoundWhenPlaceDoesNotExist() {
        UUID missingId = UUID.randomUUID();
        PlaceUpsertRequest validRequest = sampleUpsertRequest("https://maps.google.com/?q=21.0285,105.8542", 40000, 80000);

        when(placeSpatialRepository.updatePlace(missingId, validRequest)).thenReturn(0);
        when(placeSpatialRepository.archivePlace(missingId)).thenReturn(0);

        assertThatThrownBy(() -> placeService.updatePlace(missingId, validRequest))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> placeService.deletePlace(missingId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void createPlaceShouldRejectInvalidGoogleMapsUrlAndInvalidPriceRange() {
        UUID adminId = UUID.randomUUID();
        PlaceUpsertRequest httpUrlRequest = sampleUpsertRequest("http://maps.google.com/?q=hanoi", 40000, 80000);
        PlaceUpsertRequest spacedUrlRequest = sampleUpsertRequest("https://maps.google.com/?q=ha noi", 40000, 80000);
        PlaceUpsertRequest invalidPriceRequest = sampleUpsertRequest("https://maps.google.com/?q=hanoi", 120000, 50000);

        assertThatThrownBy(() -> placeService.createPlace(httpUrlRequest, adminId))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("https://");

        assertThatThrownBy(() -> placeService.createPlace(spacedUrlRequest, adminId))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("https://");

        assertThatThrownBy(() -> placeService.createPlace(invalidPriceRequest, adminId))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Giá tối đa");

        verify(placeSpatialRepository, never()).insertPlace(any(), any());
    }

    @Test
    void createPlaceShouldPersistValidPlaceAndReplaceTags() {
        UUID adminId = UUID.randomUUID();
        UUID createdId = UUID.randomUUID();
        PlaceUpsertRequest request = sampleUpsertRequest("https://maps.google.com/?q=21.0285,105.8542", 45000, 90000);
        PlaceRow createdRow = samplePlaceRow(createdId, request.name(), null, request.openHoursJson());

        when(placeSpatialRepository.insertPlace(request, adminId)).thenReturn(createdId);
        when(placeSpatialRepository.findByIdWithCoordinates(createdId, null, null))
                .thenReturn(Optional.of(createdRow));
        when(placeSpatialRepository.findTagsByPlaceIds(List.of(createdId)))
                .thenReturn(Map.of(createdId, List.of(
                        new PlaceTagDto("MOOD_CHILL", "MOOD", "Chill thư giãn", BigDecimal.ONE)
                )));

        PlaceSummaryResponse result = placeService.createPlace(request, adminId);

        assertThat(result.id()).isEqualTo(createdId);
        assertThat(result.googleMapsUrl()).isEqualTo("https://maps.google.com/?q=21.0285,105.8542");
        assertThat(result.tags()).hasSize(1);
        verify(placeSpatialRepository).insertPlace(request, adminId);
        verify(placeSpatialRepository).replacePlaceTags(createdId, List.of("MOOD_CHILL"));
    }

    @Test
    void updatePlaceShouldReadWithActiveOnlyFalseSoAdminCanUpdateArchivedPlace() {
        UUID placeId = UUID.randomUUID();
        PlaceUpsertRequest request = sampleUpsertRequest("https://maps.google.com/?q=21.0285,105.8542", 45000, 90000);
        PlaceRow archivedRow = new PlaceRow(
                placeId,
                request.name(),
                PlaceCategory.DRINK.name(),
                21.0285,
                105.8542,
                null,
                request.address(),
                request.district(),
                request.openHoursJson(),
                45000,
                90000,
                0,
                5000,
                request.googleMapsUrl(),
                null,
                new BigDecimal("4.60"),
                120,
                "ARCHIVED"
        );

        when(placeSpatialRepository.updatePlace(placeId, request)).thenReturn(1);
        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null, false))
                .thenReturn(Optional.of(archivedRow));
        when(placeSpatialRepository.findTagsByPlaceIds(List.of(placeId)))
                .thenReturn(Map.of());

        PlaceSummaryResponse result = placeService.updatePlace(placeId, request);

        assertThat(result.id()).isEqualTo(placeId);
        assertThat(result.status()).isEqualTo("ARCHIVED");
        verify(placeSpatialRepository).findByIdWithCoordinates(placeId, null, null, false);
    }

    @Test
    void suggestPlaceShouldPersistWithPendingStatusAndReplaceTags() {
        UUID userId = UUID.randomUUID();
        UUID suggestedId = UUID.randomUUID();
        PlaceUpsertRequest request = sampleUpsertRequest("https://maps.google.com/?q=21.0285,105.8542", 35000, 70000);
        PlaceRow pendingRow = samplePlaceRowWithStatus(suggestedId, request.name(), "PENDING");

        when(placeSpatialRepository.insertPlace(request, userId, PlaceStatus.PENDING)).thenReturn(suggestedId);
        when(placeSpatialRepository.findByIdWithCoordinates(suggestedId, null, null, false))
                .thenReturn(Optional.of(pendingRow));
        when(placeSpatialRepository.findTagsByPlaceIds(List.of(suggestedId)))
                .thenReturn(Map.of(suggestedId, List.of(
                        new PlaceTagDto("MOOD_CHILL", "MOOD", "Chill thư giãn", BigDecimal.ONE)
                )));

        PlaceSummaryResponse result = placeService.suggestPlace(request, userId);

        assertThat(result.id()).isEqualTo(suggestedId);
        assertThat(result.status()).isEqualTo("PENDING");
        assertThat(result.tags()).hasSize(1);
        verify(placeSpatialRepository).insertPlace(request, userId, PlaceStatus.PENDING);
        verify(placeSpatialRepository).replacePlaceTags(suggestedId, List.of("MOOD_CHILL"));
    }

    @Test
    void approveAndRejectPlaceShouldTransitionStatusOrThrowNotFound() {
        UUID placeId = UUID.randomUUID();
        UUID missingId = UUID.randomUUID();
        PlaceRow activeRow = samplePlaceRowWithStatus(placeId, "Quán Đề Xuất", "ACTIVE");
        PlaceRow rejectedRow = samplePlaceRowWithStatus(placeId, "Quán Đề Xuất", "REJECTED");

        when(placeSpatialRepository.updateStatus(placeId, "ACTIVE")).thenReturn(1);
        when(placeSpatialRepository.updateStatus(placeId, "REJECTED")).thenReturn(1);
        when(placeSpatialRepository.updateStatus(missingId, "ACTIVE")).thenReturn(0);
        when(placeSpatialRepository.findByIdWithCoordinates(placeId, null, null, false))
                .thenReturn(Optional.of(activeRow), Optional.of(rejectedRow));
        when(placeSpatialRepository.findTagsByPlaceIds(List.of(placeId)))
                .thenReturn(Map.of());

        PlaceSummaryResponse approved = placeService.approvePlace(placeId);
        assertThat(approved.status()).isEqualTo("ACTIVE");

        PlaceSummaryResponse rejected = placeService.rejectPlace(placeId);
        assertThat(rejected.status()).isEqualTo("REJECTED");

        assertThatThrownBy(() -> placeService.approvePlace(missingId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    private PlaceRow samplePlaceRowWithStatus(UUID id, String name, String status) {
        return new PlaceRow(
                id,
                name,
                PlaceCategory.DRINK.name(),
                21.0285,
                105.8542,
                null,
                "39 Nguyễn Hữu Huân, Hoàn Kiếm, Hà Nội",
                "Hoàn Kiếm",
                Map.of("default", Map.of("open", "08:00", "close", "22:00")),
                40000,
                80000,
                0,
                5000,
                "https://maps.google.com/?q=21.0285,105.8542",
                null,
                new BigDecimal("4.60"),
                0,
                status
        );
    }

    private PlaceRow samplePlaceRow(UUID id, String name, Double distanceKm, Map<String, Object> openHoursJson) {
        return new PlaceRow(
                id,
                name,
                PlaceCategory.DRINK.name(),
                21.0285,
                105.8542,
                distanceKm,
                "39 Nguyễn Hữu Huân, Hoàn Kiếm, Hà Nội",
                "Hoàn Kiếm",
                openHoursJson,
                40000,
                80000,
                0,
                5000,
                "https://maps.google.com/?q=21.0285,105.8542",
                null,
                new BigDecimal("4.60"),
                120,
                "ACTIVE"
        );
    }

    private PlaceUpsertRequest sampleUpsertRequest(String googleMapsUrl, int minPrice, int maxPrice) {
        return new PlaceUpsertRequest(
                "Quán Cà Phê Test",
                PlaceCategory.DRINK,
                21.0285,
                105.8542,
                "12 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội",
                "Hoàn Kiếm",
                Map.of("default", Map.of("open", "08:00", "close", "22:00")),
                minPrice,
                maxPrice,
                0,
                5000,
                googleMapsUrl,
                null,
                List.of("MOOD_CHILL")
        );
    }
}
