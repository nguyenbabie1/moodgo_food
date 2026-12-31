package com.moodgo.places.service;

import com.moodgo.common.exception.DuplicateResourceException;
import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.places.dto.AdminPlaceImageItem;
import com.moodgo.places.dto.AdminPlaceImagePageResponse;
import com.moodgo.places.dto.ContextTagResponse;
import com.moodgo.places.dto.PlaceSummaryResponse;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.dto.PlaceUpsertRequest;
import com.moodgo.places.dto.SyncRealImagesResponse;
import com.moodgo.places.entity.Place;
import com.moodgo.places.entity.PlaceCategory;
import com.moodgo.places.entity.PlaceStatus;
import com.moodgo.places.provider.ExternalPlaceCandidate;
import com.moodgo.places.provider.GooglePlacesProvider;
import com.moodgo.places.provider.LivePlaceDiscoveryService;
import com.moodgo.places.provider.OsmOverpassProvider;
import com.moodgo.places.provider.SerperMapsProvider;
import com.moodgo.places.repository.ContextTagRepository;
import com.moodgo.places.repository.PlaceRepository;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URISyntaxException;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

@Service
public class PlaceService {

    public static final ZoneId HANOI_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_LIMIT = 100;
    private static final double MIN_RADIUS_KM = 0.1;
    private static final double MAX_RADIUS_KM = 50.0;
    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ofPattern("H:mm");
    private static final int DEFAULT_ADMIN_PAGE_SIZE = 20;
    private static final int MAX_ADMIN_PAGE_SIZE = 100;
    private static final Pattern SAFE_MEDIA_KEY_PATTERN = Pattern.compile(
            "^(/api/media/)?[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\.(jpg|jpeg|png|webp)$"
    );

    private final PlaceSpatialRepository placeSpatialRepository;
    private final ContextTagRepository contextTagRepository;
    private final PlaceRepository placeRepository;
    private final LivePlaceDiscoveryService livePlaceDiscoveryService;
    private final SerperMapsProvider serperMapsProvider;
    private final GooglePlacesProvider googlePlacesProvider;
    private final OsmOverpassProvider osmOverpassProvider;
    private final Clock clock;
    private final AtomicBoolean realImageSyncInProgress = new AtomicBoolean(false);

    @Autowired
    public PlaceService(
            PlaceSpatialRepository placeSpatialRepository,
            ContextTagRepository contextTagRepository,
            PlaceRepository placeRepository,
            LivePlaceDiscoveryService livePlaceDiscoveryService,
            SerperMapsProvider serperMapsProvider,
            GooglePlacesProvider googlePlacesProvider,
            OsmOverpassProvider osmOverpassProvider
    ) {
        this(placeSpatialRepository, contextTagRepository, placeRepository, livePlaceDiscoveryService, serperMapsProvider, googlePlacesProvider, osmOverpassProvider, Clock.system(HANOI_ZONE));
    }

    public PlaceService(
            PlaceSpatialRepository placeSpatialRepository,
            ContextTagRepository contextTagRepository,
            Clock clock
    ) {
        this(placeSpatialRepository, contextTagRepository, null, null, null, null, null, clock);
    }

    public PlaceService(
            PlaceSpatialRepository placeSpatialRepository,
            ContextTagRepository contextTagRepository,
            PlaceRepository placeRepository,
            LivePlaceDiscoveryService livePlaceDiscoveryService,
            SerperMapsProvider serperMapsProvider,
            GooglePlacesProvider googlePlacesProvider,
            OsmOverpassProvider osmOverpassProvider,
            Clock clock
    ) {
        this.placeSpatialRepository = placeSpatialRepository;
        this.contextTagRepository = contextTagRepository;
        this.placeRepository = placeRepository;
        this.livePlaceDiscoveryService = livePlaceDiscoveryService;
        this.serperMapsProvider = serperMapsProvider;
        this.googlePlacesProvider = googlePlacesProvider;
        this.osmOverpassProvider = osmOverpassProvider;
        this.clock = clock;
    }

    @Transactional
    public List<PlaceSummaryResponse> findNearby(
            double latitude,
            double longitude,
            double radiusKm,
            PlaceCategory category,
            Integer maxBudget,
            boolean openNowOnly,
            int limit
    ) {
        int safeLimit = Math.max(1, Math.min(limit, MAX_LIMIT));
        double safeRadiusKm = Math.max(MIN_RADIUS_KM, Math.min(radiusKm, MAX_RADIUS_KM));
        double radiusMeters = safeRadiusKm * 1000.0;
        int queryLimit = openNowOnly ? Math.min(safeLimit * 3, 200) : safeLimit;

        if (livePlaceDiscoveryService != null) {
            livePlaceDiscoveryService.ensurePlacesForArea(latitude, longitude, safeRadiusKm);
        }

        List<PlaceRow> rows = placeSpatialRepository.findNearby(
                latitude, longitude, radiusMeters, category, maxBudget, queryLimit
        );
        if (rows.isEmpty()) {
            return Collections.emptyList();
        }

        ZonedDateTime nowHanoi = ZonedDateTime.now(clock).withZoneSameInstant(HANOI_ZONE);
        List<PlaceRow> filteredRows = openNowOnly
                ? rows.stream()
                .filter(row -> isOpenAt(row.openHoursJson(), nowHanoi))
                .limit(safeLimit)
                .toList()
                : rows.stream().limit(safeLimit).toList();

        if (filteredRows.isEmpty()) {
            return Collections.emptyList();
        }

        List<UUID> placeIds = filteredRows.stream().map(PlaceRow::id).toList();
        Map<UUID, List<PlaceTagDto>> tagsByPlaceId = placeSpatialRepository.findTagsByPlaceIds(placeIds);

        return filteredRows.stream()
                .map(row -> toSummaryResponse(
                        row,
                        isOpenAt(row.openHoursJson(), nowHanoi),
                        tagsByPlaceId.getOrDefault(row.id(), Collections.emptyList())
                ))
                .toList();
    }

    public List<PlaceSummaryResponse> searchPlaces(
            String query,
            Double latitude,
            Double longitude,
            double radiusKm,
            int limit
    ) {
        if (query == null || query.isBlank()) {
            return Collections.emptyList();
        }
        String trimmed = query.trim();
        int safeLimit = Math.max(1, Math.min(limit, 20));
        boolean hasCoords = latitude != null && longitude != null;
        double safeLat = hasCoords ? latitude : 21.0285;
        double safeLng = hasCoords ? longitude : 105.8542;
        Double queryLat = hasCoords ? latitude : null;
        Double queryLng = hasCoords ? longitude : null;
        double safeRadiusMeters = Math.max(1000.0, Math.min(radiusKm * 1000.0, 50000.0));

        // 1. Try Serper Google Maps (0 VND no-card) -> Google Places -> 0 VND OSM Nominatim
        Set<UUID> syncedIdSet = new LinkedHashSet<>();
        if (serperMapsProvider != null && serperMapsProvider.isEnabled()) {
            List<ExternalPlaceCandidate> serperResults = serperMapsProvider.searchByText(
                    trimmed, safeLat, safeLng, safeLimit
            );
            for (ExternalPlaceCandidate candidate : serperResults) {
                placeSpatialRepository.upsertExternalPlaceReturningId(candidate)
                        .ifPresent(syncedIdSet::add);
            }
        }
        if (syncedIdSet.isEmpty() && googlePlacesProvider != null && googlePlacesProvider.isEnabled()) {
            List<ExternalPlaceCandidate> googleResults = googlePlacesProvider.searchByText(
                    trimmed, safeLat, safeLng, safeRadiusMeters, safeLimit
            );
            for (ExternalPlaceCandidate candidate : googleResults) {
                placeSpatialRepository.upsertExternalPlaceReturningId(candidate)
                        .ifPresent(syncedIdSet::add);
            }
        }
        if (syncedIdSet.isEmpty() && osmOverpassProvider != null && osmOverpassProvider.isEnabled()) {
            List<ExternalPlaceCandidate> osmResults = osmOverpassProvider.searchByText(
                    trimmed, safeLat, safeLng, safeLimit
            );
            for (ExternalPlaceCandidate candidate : osmResults) {
                placeSpatialRepository.upsertExternalPlaceReturningId(candidate)
                        .ifPresent(syncedIdSet::add);
            }
        }

        // 2. Always return freshly synced external results first (never dropped by SQL LIKE),
        //    then merge additional accent-insensitive PostGIS matches up to safeLimit.
        Map<UUID, PlaceRow> mergedById = new LinkedHashMap<>();
        if (!syncedIdSet.isEmpty()) {
            List<PlaceRow> syncedRows = placeSpatialRepository.findActiveByIdsWithCoordinates(
                    new ArrayList<>(syncedIdSet), queryLat, queryLng
            );
            for (PlaceRow row : syncedRows) {
                mergedById.put(row.id(), row);
            }
        }
        if (mergedById.size() < safeLimit) {
            List<PlaceRow> dbRows = placeSpatialRepository.searchActiveByKeyword(trimmed, queryLat, queryLng, safeLimit);
            for (PlaceRow row : dbRows) {
                mergedById.putIfAbsent(row.id(), row);
                if (mergedById.size() >= safeLimit) {
                    break;
                }
            }
        }

        List<PlaceRow> rows = new ArrayList<>(mergedById.values());
        if (rows.isEmpty()) {
            return Collections.emptyList();
        }

        ZonedDateTime nowHanoi = ZonedDateTime.now(clock).withZoneSameInstant(HANOI_ZONE);
        List<UUID> placeIds = rows.stream().map(PlaceRow::id).toList();
        Map<UUID, List<PlaceTagDto>> tagsByPlaceId = placeSpatialRepository.findTagsByPlaceIds(placeIds);

        return rows.stream()
                .map(row -> toSummaryResponse(
                        row,
                        isOpenAt(row.openHoursJson(), nowHanoi),
                        tagsByPlaceId.getOrDefault(row.id(), Collections.emptyList())
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PlaceSummaryResponse> autocompletePlaces(
            String query,
            Double latitude,
            Double longitude,
            int limit
    ) {
        if (query == null || query.trim().length() < 2) {
            return Collections.emptyList();
        }
        int safeLimit = Math.max(1, Math.min(limit, 12));
        List<PlaceRow> rows = placeSpatialRepository.searchActiveByKeyword(query.trim(), latitude, longitude, safeLimit);
        if (rows.isEmpty()) {
            return Collections.emptyList();
        }

        ZonedDateTime nowHanoi = ZonedDateTime.now(clock).withZoneSameInstant(HANOI_ZONE);
        List<UUID> placeIds = rows.stream().map(PlaceRow::id).toList();
        Map<UUID, List<PlaceTagDto>> tagsByPlaceId = placeSpatialRepository.findTagsByPlaceIds(placeIds);

        return rows.stream()
                .map(row -> toSummaryResponse(
                        row,
                        isOpenAt(row.openHoursJson(), nowHanoi),
                        tagsByPlaceId.getOrDefault(row.id(), Collections.emptyList())
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public PlaceSummaryResponse getById(UUID id, Double latitude, Double longitude) {
        PlaceRow row = placeSpatialRepository.findByIdWithCoordinates(id, latitude, longitude)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + id));

        return enrichPlaceRow(row);
    }

    @Transactional
    public PlaceSummaryResponse createPlace(PlaceUpsertRequest request, UUID createdBy) {
        validateUpsertRequest(request);
        UUID placeId = placeSpatialRepository.insertPlace(request, createdBy);
        if (request.tagCodes() != null) {
            placeSpatialRepository.replacePlaceTags(placeId, request.tagCodes());
        }
        return getById(placeId, null, null);
    }

    @Transactional
    public PlaceSummaryResponse suggestPlace(PlaceUpsertRequest request, UUID userId) {
        validateUpsertRequest(request);
        UUID placeId = placeSpatialRepository.insertPlace(request, userId, PlaceStatus.PENDING);
        if (request.tagCodes() != null) {
            placeSpatialRepository.replacePlaceTags(placeId, request.tagCodes());
        }
        PlaceRow row = placeSpatialRepository.findByIdWithCoordinates(placeId, null, null, false)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm vừa đề xuất với ID: " + placeId));
        return enrichPlaceRow(row);
    }

    @Transactional(readOnly = true)
    public List<PlaceSummaryResponse> listPendingPlaces() {
        List<PlaceRow> rows = placeSpatialRepository.findByStatusOrderByCreatedAtDesc(PlaceStatus.PENDING.name());
        if (rows.isEmpty()) {
            return Collections.emptyList();
        }
        ZonedDateTime nowHanoi = ZonedDateTime.now(clock).withZoneSameInstant(HANOI_ZONE);
        List<UUID> placeIds = rows.stream().map(PlaceRow::id).toList();
        Map<UUID, List<PlaceTagDto>> tagsByPlaceId = placeSpatialRepository.findTagsByPlaceIds(placeIds);
        return rows.stream()
                .map(row -> toSummaryResponse(
                        row,
                        isOpenAt(row.openHoursJson(), nowHanoi),
                        tagsByPlaceId.getOrDefault(row.id(), Collections.emptyList())
                ))
                .toList();
    }

    @Transactional
    public PlaceSummaryResponse approvePlace(UUID id) {
        return transitionPlaceStatus(id, PlaceStatus.ACTIVE);
    }

    @Transactional
    public PlaceSummaryResponse rejectPlace(UUID id) {
        return transitionPlaceStatus(id, PlaceStatus.REJECTED);
    }

    @Transactional(readOnly = true)
    public AdminPlaceImagePageResponse listAdminPlaces(String search, PlaceCategory category, int page, int size) {
        if (placeRepository == null) {
            throw new IllegalStateException("PlaceRepository chưa được khởi tạo");
        }
        int safePage = Math.max(0, page);
        int safeSize = size <= 0 ? DEFAULT_ADMIN_PAGE_SIZE : Math.min(size, MAX_ADMIN_PAGE_SIZE);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        String trimmedSearch = search != null ? search.trim() : "";
        Page<Place> resultPage;
        if (!trimmedSearch.isEmpty() && category != null) {
            String pattern = "%" + escapeLike(trimmedSearch.toLowerCase(Locale.ROOT)) + "%";
            resultPage = placeRepository.searchAdminPlacesByCategory(category, pattern, pageable);
        } else if (!trimmedSearch.isEmpty()) {
            String pattern = "%" + escapeLike(trimmedSearch.toLowerCase(Locale.ROOT)) + "%";
            resultPage = placeRepository.searchAdminPlaces(pattern, pageable);
        } else if (category != null) {
            resultPage = placeRepository.findByCategory(category, pageable);
        } else {
            resultPage = placeRepository.findAll(pageable);
        }

        List<AdminPlaceImageItem> items = resultPage.getContent().stream()
                .map(AdminPlaceImageItem::from)
                .toList();

        return new AdminPlaceImagePageResponse(
                items,
                resultPage.getNumber(),
                resultPage.getSize(),
                resultPage.getTotalElements(),
                resultPage.getTotalPages()
        );
    }

    @Transactional
    public AdminPlaceImageItem updatePlaceCoverImage(UUID id, String rawCoverImageKey) {
        if (placeRepository == null) {
            throw new IllegalStateException("PlaceRepository chưa được khởi tạo");
        }
        Place place = placeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + id));

        String validatedKey = validateAndNormalizeCoverImageKey(rawCoverImageKey);
        place.setCoverImageKey(validatedKey);
        Place saved = placeRepository.save(place);
        return AdminPlaceImageItem.from(saved);
    }

    private String validateAndNormalizeCoverImageKey(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            return null;
        }
        String trimmed = rawKey.trim();
        if (trimmed.length() > 500 || trimmed.contains("..") || containsWhitespace(trimmed)) {
            throw new IllegalArgumentException("Đường dẫn ảnh bìa không hợp lệ");
        }
        if (SAFE_MEDIA_KEY_PATTERN.matcher(trimmed).matches()) {
            return trimmed;
        }
        try {
            URI uri = new URI(trimmed);
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && !uri.getHost().isBlank()) {
                return trimmed;
            }
        } catch (URISyntaxException ignored) {
            // Fall through to error
        }
        throw new IllegalArgumentException(
                "Ảnh bìa chỉ chấp nhận ảnh đã tải lên (/api/media/...) hoặc đường dẫn https://"
        );
    }

    private boolean containsWhitespace(String value) {
        for (int i = 0; i < value.length(); i++) {
            if (Character.isWhitespace(value.charAt(i))) {
                return true;
            }
        }
        return false;
    }

    private String escapeLike(String input) {
        return input
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }

    private PlaceSummaryResponse transitionPlaceStatus(UUID id, PlaceStatus targetStatus) {
        int updated = placeSpatialRepository.updateStatus(id, targetStatus.name());
        if (updated == 0) {
            throw new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + id);
        }
        PlaceRow row = placeSpatialRepository.findByIdWithCoordinates(id, null, null, false)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + id));
        return enrichPlaceRow(row);
    }

    @Transactional
    public PlaceSummaryResponse updatePlace(UUID id, PlaceUpsertRequest request) {
        validateUpsertRequest(request);
        int updated = placeSpatialRepository.updatePlace(id, request);
        if (updated == 0) {
            throw new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + id);
        }
        if (request.tagCodes() != null) {
            placeSpatialRepository.replacePlaceTags(id, request.tagCodes());
        }
        PlaceRow row = placeSpatialRepository.findByIdWithCoordinates(id, null, null, false)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + id));
        return enrichPlaceRow(row);
    }

    private PlaceSummaryResponse enrichPlaceRow(PlaceRow row) {
        ZonedDateTime nowHanoi = ZonedDateTime.now(clock).withZoneSameInstant(HANOI_ZONE);
        Map<UUID, List<PlaceTagDto>> tagsByPlaceId = placeSpatialRepository.findTagsByPlaceIds(List.of(row.id()));

        return toSummaryResponse(
                row,
                isOpenAt(row.openHoursJson(), nowHanoi),
                tagsByPlaceId.getOrDefault(row.id(), Collections.emptyList())
        );
    }

    @Transactional
    public void deletePlace(UUID id) {
        int archived = placeSpatialRepository.archivePlace(id);
        if (archived == 0) {
            throw new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + id);
        }
    }

    @Transactional(readOnly = true)
    public List<ContextTagResponse> listContextTags() {
        return contextTagRepository.findAllByOrderByGroupTypeAscIdAsc().stream()
                .map(ContextTagResponse::from)
                .toList();
    }

    public SyncRealImagesResponse syncRealImagesForStockPlaces(int batchSize) {
        int safeBatch = Math.max(1, Math.min(batchSize, 15));
        boolean useSerper = serperMapsProvider != null && serperMapsProvider.isEnabled();
        boolean useGoogle = !useSerper && googlePlacesProvider != null && googlePlacesProvider.isEnabled();

        if (!useSerper && !useGoogle) {
            throw new IllegalArgumentException(
                    "Chưa cấu hình hoặc đã hết hạn mức SERPER_API_KEY / GOOGLE_PLACES_API_KEY."
            );
        }

        if (!realImageSyncInProgress.compareAndSet(false, true)) {
            throw new DuplicateResourceException(
                    "Đang có một tiến trình đồng bộ ảnh thật Google Maps khác đang chạy, vui lòng đợi hoàn tất."
            );
        }

        try {
            String providerUsed = useSerper ? SerperMapsProvider.PROVIDER_CODE : "GOOGLE_PLACES";
            List<PlaceRow> targets = placeSpatialRepository.findActivePlacesWithStockOrMissingImages(safeBatch);
            int processed = 0;
            int updated = 0;
            int skipped = 0;

            for (PlaceRow row : targets) {
                if (useSerper ? !serperMapsProvider.isEnabled() : !googlePlacesProvider.isEnabled()) {
                    break;
                }
                processed++;
                ExternalPlaceCandidate match = null;
                if (useSerper) {
                    match = serperMapsProvider.findBestRealPhotoMatch(
                            row.name(), row.address(), row.latitude(), row.longitude()
                    );
                } else {
                    String query = row.address() != null && !row.address().isBlank()
                            ? row.name() + " " + row.address()
                            : row.name();
                    List<ExternalPlaceCandidate> found = googlePlacesProvider.searchByText(
                            query, row.latitude(), row.longitude(), 5000.0, 5
                    );
                    for (ExternalPlaceCandidate c : found) {
                        if (SerperMapsProvider.isRealVenuePhoto(c.coverImageKey())
                                && SerperMapsProvider.haversineMeters(row.latitude(), row.longitude(), c.latitude(), c.longitude()) <= 600.0) {
                            match = c;
                            break;
                        }
                    }
                }

                if (match != null && SerperMapsProvider.isRealVenuePhoto(match.coverImageKey())) {
                    placeSpatialRepository.updateRealImageAndMapsUrl(
                            row.id(), match.coverImageKey(), match.googleMapsUrl()
                    );
                    updated++;
                } else {
                    placeSpatialRepository.markImageSyncAttempted(row.id());
                    skipped++;
                }
            }

            int remaining = placeSpatialRepository.countActivePlacesWithStockOrMissingImages();
            return new SyncRealImagesResponse(processed, updated, skipped, remaining, providerUsed);
        } finally {
            realImageSyncInProgress.set(false);
        }
    }

    public boolean isOpenAt(Map<String, Object> openHoursJson, ZonedDateTime dateTime) {
        if (openHoursJson == null || openHoursJson.isEmpty()) {
            return false;
        }

        Map<?, ?> schedule = resolveScheduleMap(openHoursJson, dateTime.getDayOfWeek());
        if (schedule == null) {
            return false;
        }

        Object openObj = schedule.get("open");
        Object closeObj = schedule.get("close");
        if (!(openObj instanceof String openStr) || !(closeObj instanceof String closeStr)) {
            return false;
        }

        String openTrimmed = openStr.trim();
        String closeTrimmed = closeStr.trim();
        if ("24:00".equals(closeTrimmed) && ("00:00".equals(openTrimmed) || "0:00".equals(openTrimmed))) {
            return true;
        }

        LocalTime openTime = parseTime(openTrimmed);
        LocalTime closeTime = "24:00".equals(closeTrimmed) ? LocalTime.MAX : parseTime(closeTrimmed);
        if (openTime == null || closeTime == null) {
            return false;
        }

        if (openTime.equals(closeTime)) {
            return true;
        }

        LocalTime currentTime = dateTime.toLocalTime();
        if (openTime.isBefore(closeTime)) {
            return !currentTime.isBefore(openTime) && currentTime.isBefore(closeTime);
        }
        // Overnight schedule (e.g. 18:00 - 02:00)
        return !currentTime.isBefore(openTime) || currentTime.isBefore(closeTime);
    }

    private Map<?, ?> resolveScheduleMap(Map<String, Object> openHoursJson, DayOfWeek dayOfWeek) {
        if (openHoursJson.containsKey("open") && openHoursJson.containsKey("close")) {
            return openHoursJson;
        }
        String dayKey = dayOfWeek.name().substring(0, 3).toLowerCase(Locale.ROOT);
        Object dayValue = openHoursJson.get(dayKey);
        if (dayValue instanceof Map<?, ?> dayMap) {
            return dayMap;
        }
        Object defaultValue = openHoursJson.get("default");
        if (defaultValue instanceof Map<?, ?> defaultMap) {
            return defaultMap;
        }
        return null;
    }

    private LocalTime parseTime(String raw) {
        try {
            return LocalTime.parse(raw, TIME_FORMATTER);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private void validateUpsertRequest(PlaceUpsertRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Dữ liệu địa điểm không được để trống");
        }
        if (request.avgPriceMin() != null && request.avgPriceMax() != null
                && request.avgPriceMax() < request.avgPriceMin()) {
            throw new IllegalArgumentException("Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu");
        }
        if (request.googleMapsUrl() != null && !request.googleMapsUrl().isBlank()) {
            String trimmed = request.googleMapsUrl().trim();
            if (!trimmed.startsWith("https://") || trimmed.contains(" ")) {
                throw new IllegalArgumentException("Google Maps URL phải bắt đầu bằng https://");
            }
        }
    }

    private PlaceSummaryResponse toSummaryResponse(
            PlaceRow row,
            boolean openNow,
            List<PlaceTagDto> tags
    ) {
        Double roundedDistance = row.distanceKm() != null
                ? Math.round(row.distanceKm() * 100.0) / 100.0
                : null;

        return new PlaceSummaryResponse(
                row.id(),
                row.name(),
                row.category(),
                row.latitude(),
                row.longitude(),
                roundedDistance,
                row.address(),
                row.district(),
                row.openHoursJson(),
                openNow,
                row.avgPriceMin(),
                row.avgPriceMax(),
                row.entranceFee(),
                row.parkingFee(),
                row.googleMapsUrl(),
                row.coverImageKey(),
                row.avgRating(),
                row.reviewCount(),
                row.status(),
                tags
        );
    }
}
