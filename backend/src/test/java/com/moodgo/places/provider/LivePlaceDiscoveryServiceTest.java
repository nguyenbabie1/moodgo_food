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
    void ensurePlacesShouldFallbackToOsmWhenGoogleDisabledAndUpsertPlaces() {
        PlacesProviderProperties props = new PlacesProviderProperties("", 100, true, 10, 168);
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

        when(placeSpatialRepository.countActiveNearby(anyDouble(), anyDouble(), anyDouble())).thenReturn(0);
        when(placeSpatialRepository.isSyncCellFresh(any(), eq(168))).thenReturn(false);
        when(googleProvider.isEnabled()).thenReturn(false);
        when(osmProvider.isEnabled()).thenReturn(true);
        when(osmProvider.providerCode()).thenReturn("OSM_OVERPASS");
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
    void ensurePlacesShouldSkipWhenOutsideVietnamBounds() {
        PlacesProviderProperties props = new PlacesProviderProperties("", 100, true, 10, 168);
        LivePlaceDiscoveryService service = new LivePlaceDiscoveryService(
                List.of(osmProvider),
                placeSpatialRepository,
                props
        );

        service.ensurePlacesForArea(48.8566, 2.3522, 5.0); // Paris

        assertThat(LivePlaceDiscoveryService.isWithinVietnamBounds(10.7769, 106.7009)).isTrue();
        assertThat(LivePlaceDiscoveryService.isWithinVietnamBounds(48.8566, 2.3522)).isFalse();
        verify(placeSpatialRepository, never()).countActiveNearby(anyDouble(), anyDouble(), anyDouble());
    }
}
