package com.moodgo.places.provider;

import com.moodgo.config.PlacesProviderProperties;
import com.moodgo.places.repository.PlaceSpatialRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
public class LivePlaceDiscoveryService {

    private static final double GRID_STEP = 0.03; // ~3.3 km cell
    private static final int MAX_SYNC_RESULTS = 20;
    private static final int MAX_LOCAL_CELLS = 1000;
    private static final int LOCK_STRIPES = 256;
    private static final String SERPER_PROVIDER_CODE = SerperMapsProvider.PROVIDER_CODE;
    private static final String GOOGLE_PROVIDER_CODE = "GOOGLE_PLACES";

    private final List<ExternalPlaceProvider> providers;
    private final PlaceSpatialRepository placeSpatialRepository;
    private final PlacesProviderProperties properties;
    private final ConcurrentHashMap<String, Instant> localSyncedCells = new ConcurrentHashMap<>();
    private final Object[] lockStripes = new Object[LOCK_STRIPES];

    public LivePlaceDiscoveryService(
            List<ExternalPlaceProvider> providers,
            PlaceSpatialRepository placeSpatialRepository,
            PlacesProviderProperties properties
    ) {
        this.providers = providers != null ? providers : List.of();
        this.placeSpatialRepository = placeSpatialRepository;
        this.properties = properties;
        for (int i = 0; i < LOCK_STRIPES; i++) {
            this.lockStripes[i] = new Object();
        }
    }

    /**
     * Ensures the area around (latitude, longitude) has real places cached in PostGIS.
     * - When Google Places API Key is configured: always prioritizes syncing real Google Maps
     *   places & Google photos for any cell not yet synced by GOOGLE_PLACES (even if old seed
     *   places exist in that area).
     * - Otherwise falls back to OSM Overpass (0 VND) when the area has fewer than threshold places.
     */
    public void ensurePlacesForArea(double latitude, double longitude, double radiusKm) {
        if (!isValidCoordinates(latitude, longitude) || !isWithinVietnamBounds(latitude, longitude)) {
            return;
        }

        String gridKey = toGridKey(latitude, longitude);
        Instant now = Instant.now();
        Instant localExpiry = localSyncedCells.get(gridKey);
        if (localExpiry != null && now.isBefore(localExpiry)) {
            return;
        }

        Object lock = lockStripes[Math.floorMod(gridKey.hashCode(), LOCK_STRIPES)];
        synchronized (lock) {
            Instant rechecked = localSyncedCells.get(gridKey);
            if (rechecked != null && Instant.now().isBefore(rechecked)) {
                return;
            }

            try {
                double checkRadiusMeters = Math.max(2000.0, Math.min(radiusKm * 1000.0, 15000.0));
                int ttlHours = properties.resolvedSyncTtlHours();

                // 1. Prioritize live Google Maps providers (Serper Maps or Google Places) whenever active
                ExternalPlaceProvider liveMapsProvider = findEnabledProvider(SERPER_PROVIDER_CODE);
                if (liveMapsProvider == null) {
                    liveMapsProvider = findEnabledProvider(GOOGLE_PROVIDER_CODE);
                }
                if (liveMapsProvider != null) {
                    String activeCode = liveMapsProvider.providerCode();
                    String syncCellCode = SERPER_PROVIDER_CODE.equals(activeCode) ? "SERPER_MAPS_V2" : activeCode;
                    if (placeSpatialRepository.isSyncCellFreshByProvider(gridKey, syncCellCode, ttlHours)) {
                        rememberSyncedCell(gridKey, Duration.ofHours(Math.min(ttlHours, 24)));
                        return;
                    }

                    List<ExternalPlaceCandidate> liveCandidates = liveMapsProvider.searchNearby(
                            latitude, longitude, checkRadiusMeters, MAX_SYNC_RESULTS
                    );
                    if (!liveCandidates.isEmpty()) {
                        int saved = upsertCandidates(liveCandidates);
                        placeSpatialRepository.markSyncCell(gridKey, syncCellCode, saved);
                        rememberSyncedCell(gridKey, Duration.ofHours(Math.min(ttlHours, 24)));
                        log.info("LivePlaceDiscoveryService synced {} real Google Maps places for grid {} via {}",
                                saved, gridKey, activeCode);
                        return;
                    }
                }

                // 2. Fallback to OSM Overpass (0 VND) only if area has too few places & wasn't synced recently
                int existing = placeSpatialRepository.countActiveNearby(latitude, longitude, checkRadiusMeters);
                if (existing >= properties.resolvedSyncThreshold()
                        || placeSpatialRepository.isSyncCellFresh(gridKey, ttlHours)) {
                    rememberSyncedCell(gridKey, Duration.ofHours(Math.min(ttlHours, 24)));
                    return;
                }

                for (ExternalPlaceProvider provider : providers) {
                    if (!provider.isEnabled()
                            || SERPER_PROVIDER_CODE.equals(provider.providerCode())
                            || GOOGLE_PROVIDER_CODE.equals(provider.providerCode())) {
                        continue;
                    }
                    List<ExternalPlaceCandidate> candidates = provider.searchNearby(
                            latitude, longitude, checkRadiusMeters, MAX_SYNC_RESULTS
                    );
                    if (candidates.isEmpty()) {
                        continue;
                    }

                    int saved = upsertCandidates(candidates);
                    placeSpatialRepository.markSyncCell(gridKey, provider.providerCode(), saved);
                    rememberSyncedCell(gridKey, Duration.ofHours(Math.min(ttlHours, 24)));
                    log.info("LivePlaceDiscoveryService synced {} places for grid {} via {}",
                            saved, gridKey, provider.providerCode());
                    return;
                }

                rememberSyncedCell(gridKey, Duration.ofMinutes(10));
            } catch (Exception ex) {
                log.warn("Live place discovery failed for grid {}: {}", gridKey, ex.getMessage());
                rememberSyncedCell(gridKey, Duration.ofMinutes(5));
            }
        }
    }

    private ExternalPlaceProvider findEnabledProvider(String code) {
        for (ExternalPlaceProvider provider : providers) {
            if (code.equals(provider.providerCode()) && provider.isEnabled()) {
                return provider;
            }
        }
        return null;
    }

    private int upsertCandidates(List<ExternalPlaceCandidate> candidates) {
        int saved = 0;
        for (ExternalPlaceCandidate candidate : candidates) {
            if (placeSpatialRepository.upsertExternalPlace(candidate)) {
                saved++;
            }
        }
        return saved;
    }

    public static String toGridKey(double latitude, double longitude) {
        double rLat = Math.round(latitude / GRID_STEP) * GRID_STEP;
        double rLng = Math.round(longitude / GRID_STEP) * GRID_STEP;
        return String.format(Locale.US, "%.2f:%.2f", rLat, rLng);
    }

    public static boolean isValidCoordinates(double latitude, double longitude) {
        return !Double.isNaN(latitude) && !Double.isNaN(longitude)
                && latitude >= -90.0 && latitude <= 90.0
                && longitude >= -180.0 && longitude <= 180.0;
    }

    public static boolean isWithinVietnamBounds(double latitude, double longitude) {
        return latitude >= 8.0 && latitude <= 23.6 && longitude >= 102.0 && longitude <= 110.0;
    }

    private void rememberSyncedCell(String gridKey, Duration ttl) {
        if (localSyncedCells.size() >= MAX_LOCAL_CELLS) {
            localSyncedCells.clear();
        }
        localSyncedCells.put(gridKey, Instant.now().plus(ttl));
    }
}
