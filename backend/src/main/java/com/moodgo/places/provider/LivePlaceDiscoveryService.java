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
    private static final int MAX_SYNC_RESULTS = 25;
    private static final int MAX_LOCAL_CELLS = 1000;

    private final List<ExternalPlaceProvider> providers;
    private final PlaceSpatialRepository placeSpatialRepository;
    private final PlacesProviderProperties properties;
    private final ConcurrentHashMap<String, Instant> localSyncedCells = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Object> cellLocks = new ConcurrentHashMap<>();

    public LivePlaceDiscoveryService(
            List<ExternalPlaceProvider> providers,
            PlaceSpatialRepository placeSpatialRepository,
            PlacesProviderProperties properties
    ) {
        this.providers = providers != null ? providers : List.of();
        this.placeSpatialRepository = placeSpatialRepository;
        this.properties = properties;
    }

    /**
     * Ensures the area around (latitude, longitude) has real places cached in PostGIS.
     * Uses L1 RAM cell cache -> PostGIS count/cell check -> Google Places (if API key configured)
     * -> OpenStreetMap Overpass (0 VND nationwide Vietnam fallback). Never throws.
     */
    public void ensurePlacesForArea(double latitude, double longitude, double radiusKm) {
        if (!isWithinVietnamBounds(latitude, longitude)) {
            return;
        }

        String gridKey = toGridKey(latitude, longitude);
        Instant now = Instant.now();
        Instant localExpiry = localSyncedCells.get(gridKey);
        if (localExpiry != null && now.isBefore(localExpiry)) {
            return;
        }

        Object lock = cellLocks.computeIfAbsent(gridKey, k -> new Object());
        synchronized (lock) {
            Instant rechecked = localSyncedCells.get(gridKey);
            if (rechecked != null && Instant.now().isBefore(rechecked)) {
                return;
            }

            try {
                double checkRadiusMeters = Math.max(3000.0, Math.min(radiusKm * 1000.0, 10000.0));
                int existing = placeSpatialRepository.countActiveNearby(latitude, longitude, checkRadiusMeters);
                int ttlHours = properties.resolvedSyncTtlHours();

                if (existing >= properties.resolvedSyncThreshold()
                        || placeSpatialRepository.isSyncCellFresh(gridKey, ttlHours)) {
                    rememberSyncedCell(gridKey, Duration.ofHours(Math.min(ttlHours, 24)));
                    return;
                }

                for (ExternalPlaceProvider provider : providers) {
                    if (!provider.isEnabled()) {
                        continue;
                    }
                    List<ExternalPlaceCandidate> candidates = provider.searchNearby(
                            latitude, longitude, checkRadiusMeters, MAX_SYNC_RESULTS
                    );
                    if (candidates.isEmpty()) {
                        continue;
                    }

                    int inserted = 0;
                    for (ExternalPlaceCandidate candidate : candidates) {
                        if (placeSpatialRepository.upsertExternalPlace(candidate)) {
                            inserted++;
                        }
                    }

                    placeSpatialRepository.markSyncCell(gridKey, provider.providerCode(), inserted);
                    rememberSyncedCell(gridKey, Duration.ofHours(Math.min(ttlHours, 24)));
                    log.info("LivePlaceDiscoveryService synced {} places for grid {} via {}",
                            inserted, gridKey, provider.providerCode());
                    return;
                }

                // Short backoff in RAM if all providers returned empty/timed out
                rememberSyncedCell(gridKey, Duration.ofMinutes(10));
            } catch (Exception ex) {
                log.warn("Live place discovery failed for grid {}: {}", gridKey, ex.getMessage());
                rememberSyncedCell(gridKey, Duration.ofMinutes(5));
            } finally {
                if (cellLocks.size() > MAX_LOCAL_CELLS) {
                    cellLocks.clear();
                }
            }
        }
    }

    public static String toGridKey(double latitude, double longitude) {
        double rLat = Math.round(latitude / GRID_STEP) * GRID_STEP;
        double rLng = Math.round(longitude / GRID_STEP) * GRID_STEP;
        return String.format(Locale.US, "%.2f:%.2f", rLat, rLng);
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
