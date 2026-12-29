package com.moodgo.places.provider;

import com.moodgo.config.PlacesProviderProperties;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.repository.PlaceSpatialRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LivePlaceDiscoveryServiceTest {

    @Mock
    private ExternalPlaceProvider googleProvider;

    @Mock
    private ExternalPlaceProvider osmProvider;

    @Mock
    private PlaceSpatialRepository placeSpatialRepository;

    @Test
    void ensurePlacesShouldAlwaysSyncGooglePlacesFirstEvenWhenSeedPlacesExist() {
        PlacesProviderProperties props = new PlacesProviderProperties("test-key", 100, "", 100, true, 10, 168);
        LivePlaceDiscoveryService service = new LivePlaceDiscoveryService(
                List.of(googleProvider, osmProvider),
                placeSpatialRepository,
                props
        );

        ExternalPlaceCandidate googleCandidate = new ExternalPlaceCandidate(
                "GOOGLE_PLACES", "ChIJ_test_123", "Phở Thìn Bờ Hồ", PlaceCategory.FOOD,
                21.0285, 105.8542, "61 Đinh Tiên Hoàng, Hoàn Kiếm, Hà Nội", "Hoàn Kiếm", "Hà Nội",
                50000, 90000, 0, 5000, "https://maps.google.com/?cid=123",
                "/api/places/google-photo?name=places/ChIJ_test_123/photos/AUc7_photo1",
                BigDecimal.valueOf(4.6), 1200
        );

        when(googleProvider.providerCode()).thenReturn("GOOGLE_PLACES");
        when(googleProvider.isEnabled()).thenReturn(true);
        when(placeSpatialRepository.isSyncCellFreshByProvider(any(), eq("GOOGLE_PLACES"), eq(168))).thenReturn(false);
        when(googleProvider.searchNearby(anyDouble(), anyDouble(), anyDouble(), anyInt()))
                .thenReturn(List.of(googleCandidate));
        when(placeSpatialRepository.upsertExternalPlace(googleCandidate)).thenReturn(true);

        service.ensurePlacesForArea(21.0285, 105.8542, 3.0);

        verify(googleProvider).searchNearby(anyDouble(), anyDouble(), anyDouble(), anyInt());
        verify(placeSpatialRepository).upsertExternalPlace(googleCandidate);
        verify(placeSpatialRepository).markSyncCell(any(), eq("GOOGLE_PLACES"), eq(1));
        verify(osmProvider, never()).searchNearby(anyDouble(), anyDouble(), anyDouble(), anyInt());
    }

    @Test
    void ensurePlacesShouldFallbackToOsmWhenGoogleDisabledAndUpsertPlaces() {
        PlacesProviderProperties props = new PlacesProviderProperties("", 100, "", 100, true, 10, 168);
        LivePlaceDiscoveryService service = new LivePlaceDiscoveryService(
                List.of(googleProvider, osmProvider),
                placeSpatialRepository,
                props
        );

        ExternalPlaceCandidate candidate = new ExternalPlaceCandidate(
                "OSM_OVERPASS", "node:123", "Cà Phê Biển Đà Nẵng", PlaceCategory.DRINK,
                16.0544, 108.2022, "Bạch Đằng, Hải Châu, Đà Nẵng", "Hải Châu", "Đà Nẵng",
                30000, 65000, 0, 5000, "https://www.google.com/maps/search/?api=1&query=16.0544,108.2022",
                "https://images.unsplash.com/photo-1509042239860-f550ce710b93", BigDecimal.valueOf(4.4), 25
        );

        when(googleProvider.providerCode()).thenReturn("GOOGLE_PLACES");
        when(googleProvider.isEnabled()).thenReturn(false);
        when(placeSpatialRepository.countActiveNearby(anyDouble(), anyDouble(), anyDouble())).thenReturn(0);
        when(placeSpatialRepository.isSyncCellFresh(any(), eq(168))).thenReturn(false);
        when(osmProvider.providerCode()).thenReturn("OSM_OVERPASS");
        when(osmProvider.isEnabled()).thenReturn(true);
        when(osmProvider.searchNearby(anyDouble(), anyDouble(), anyDouble(), anyInt())).thenReturn(List.of(candidate));
        when(placeSpatialRepository.upsertExternalPlace(candidate)).thenReturn(true);

        service.ensurePlacesForArea(16.0544, 108.2022, 5.0);

        verify(placeSpatialRepository).upsertExternalPlace(candidate);
        verify(placeSpatialRepository).markSyncCell(any(), eq("OSM_OVERPASS"), eq(1));

        // Second call within TTL hits local L1 cell cache and does not query DB/provider again
        service.ensurePlacesForArea(16.0544, 108.2022, 5.0);
        verify(osmProvider).searchNearby(anyDouble(), anyDouble(), anyDouble(), anyInt());
    }

    @Test
    void isValidCoordinatesShouldRejectInvalidLatLng() {
        assertThat(LivePlaceDiscoveryService.isValidCoordinates(10.7769, 106.7009)).isTrue();
        assertThat(LivePlaceDiscoveryService.isValidCoordinates(95.0, 106.7009)).isFalse();
        assertThat(LivePlaceDiscoveryService.isValidCoordinates(Double.NaN, 106.7009)).isFalse();

        assertThat(SerperMapsProvider.upgradeGoogleThumbnailUrl(
                "https://lh5.googleusercontent.com/p/AF1QipN123=w80-h92-k-no"
        )).isEqualTo("https://lh5.googleusercontent.com/p/AF1QipN123=w800-h600-k-no");
        assertThat(SerperMapsProvider.upgradeGoogleThumbnailUrl("javascript:alert(1)")).isNull();
    }
}
