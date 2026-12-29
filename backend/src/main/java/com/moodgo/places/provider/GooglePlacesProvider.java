package com.moodgo.places.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.moodgo.config.PlacesProviderProperties;
import com.moodgo.media.dto.LoadedMedia;
import com.moodgo.places.entity.PlaceCategory;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

@Slf4j
@Component
@Order(1)
public class GooglePlacesProvider implements ExternalPlaceProvider {

    public static final Pattern SAFE_PHOTO_NAME_PATTERN = Pattern.compile(
            "^places/[A-Za-z0-9_-]{4,200}/photos/[A-Za-z0-9_-]{4,1200}$"
    );
    public static final Pattern SAFE_PLACE_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{8,160}$");

    private static final String GOOGLE_PLACES_NEARBY_URL = "https://places.googleapis.com/v1/places:searchNearby";
    private static final String GOOGLE_PLACES_TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
    private static final String GOOGLE_PLACES_API_BASE = "https://places.googleapis.com/v1/";
    private static final String FIELD_MASK =
            "places.id,places.displayName,places.formattedAddress,places.location,"
                    + "places.rating,places.userRatingCount,places.primaryType,"
                    + "places.googleMapsUri,places.priceLevel,places.photos";
    private static final List<String> INCLUDED_TYPES = List.of(
            "restaurant", "cafe", "coffee_shop", "vietnamese_restaurant",
            "bakery", "tea_house", "bar", "tourist_attraction", "park", "museum"
    );
    private static final Duration TEXT_SEARCH_CACHE_TTL = Duration.ofMinutes(15);
    private static final Duration PHOTO_CACHE_TTL = Duration.ofHours(24);
    private static final Duration REVIEWS_CACHE_TTL = Duration.ofHours(12);
    private static final int MAX_SEARCH_CACHE_ENTRIES = 200;
    private static final int MAX_PHOTO_CACHE_ENTRIES = 120;
    private static final int MAX_REVIEWS_CACHE_ENTRIES = 300;

    private final PlacesProviderProperties properties;
    private final RestClient restClient;
    private final AtomicReference<LocalDate> quotaDay = new AtomicReference<>(LocalDate.now(ZoneOffset.UTC));
    private final AtomicInteger dailyCalls = new AtomicInteger(0);
    private final AtomicReference<Instant> forbiddenBackoffUntil = new AtomicReference<>(Instant.EPOCH);
    private final ConcurrentHashMap<String, CacheEntry<List<ExternalPlaceCandidate>>> textSearchCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CacheEntry<LoadedMedia>> photoCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CacheEntry<List<GoogleReviewDto>>> reviewsCache = new ConcurrentHashMap<>();

    public GooglePlacesProvider(PlacesProviderProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(5000);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    @Override
    public String providerCode() {
        return "GOOGLE_PLACES";
    }

    @Override
    public boolean isEnabled() {
        if (!properties.hasGoogleApiKey()) {
            return false;
        }
        if (Instant.now().isBefore(forbiddenBackoffUntil.get())) {
            return false;
        }
        resetQuotaIfNewDay();
        return dailyCalls.get() < properties.resolvedGoogleDailyLimit();
    }

    private void handleProviderException(String operation, Exception ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "";
        if (msg.contains("403") || msg.contains("PERMISSION_DENIED")) {
            forbiddenBackoffUntil.set(Instant.now().plus(Duration.ofHours(1)));
            log.warn("Google Places {} returned 403 PERMISSION_DENIED (backing off 1h to use 0 VND OSM): {}", operation, msg);
        } else {
            log.warn("Google Places {} failed: {}", operation, msg);
        }
    }

    @Override
    public List<ExternalPlaceCandidate> searchNearby(double latitude, double longitude, double radiusMeters, int maxResults) {
        if (!isEnabled()) {
            return List.of();
        }
        if (dailyCalls.incrementAndGet() > properties.resolvedGoogleDailyLimit()) {
            log.warn("Google Places daily quota cap ({}) reached; falling back to OSM.", properties.resolvedGoogleDailyLimit());
            return List.of();
        }

        double clampedRadius = Math.max(500.0, Math.min(radiusMeters, 15000.0));
        int clampedMax = Math.max(5, Math.min(maxResults, 20));

        Map<String, Object> body = Map.of(
                "includedTypes", INCLUDED_TYPES,
                "maxResultCount", clampedMax,
                "languageCode", "vi",
                "regionCode", "VN",
                "locationRestriction", Map.of(
                        "circle", Map.of(
                                "center", Map.of("latitude", latitude, "longitude", longitude),
                                "radius", clampedRadius
                        )
                )
        );

        try {
            JsonNode root = restClient.post()
                    .uri(GOOGLE_PLACES_NEARBY_URL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-Goog-Api-Key", properties.googleApiKey().trim())
                    .header("X-Goog-FieldMask", FIELD_MASK)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            List<ExternalPlaceCandidate> out = parsePlacesList(root);
            log.info("Google Places Nearby synced {} places near {},{}", out.size(), latitude, longitude);
            return out;
        } catch (Exception ex) {
            handleProviderException("Nearby search", ex);
            return List.of();
        }
    }

    /**
     * Direct Google Maps-style text search (e.g., "Phở Thìn", "Highlands Coffee Đà Nẵng").
     * Cached in RAM for 15 minutes per (query, grid) to conserve Free Tier quota.
     */
    public List<ExternalPlaceCandidate> searchByText(
            String query,
            double latitude,
            double longitude,
            double radiusMeters,
            int maxResults
    ) {
        if (query == null || query.isBlank() || !isEnabled()) {
            return List.of();
        }
        String trimmedQuery = query.trim();
        String cacheKey = trimmedQuery.toLowerCase(Locale.ROOT)
                + "@" + String.format(Locale.US, "%.2f:%.2f", latitude, longitude);

        Instant now = Instant.now();
        CacheEntry<List<ExternalPlaceCandidate>> cached = textSearchCache.get(cacheKey);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }

        if (dailyCalls.incrementAndGet() > properties.resolvedGoogleDailyLimit()) {
            log.warn("Google Places daily quota cap ({}) reached during text search.", properties.resolvedGoogleDailyLimit());
            return List.of();
        }

        double clampedRadius = Math.max(1000.0, Math.min(radiusMeters, 50000.0));
        int clampedMax = Math.max(5, Math.min(maxResults, 15));

        Map<String, Object> body = Map.of(
                "textQuery", trimmedQuery,
                "maxResultCount", clampedMax,
                "languageCode", "vi",
                "regionCode", "VN",
                "locationBias", Map.of(
                        "circle", Map.of(
                                "center", Map.of("latitude", latitude, "longitude", longitude),
                                "radius", clampedRadius
                        )
                )
        );

        try {
            JsonNode root = restClient.post()
                    .uri(GOOGLE_PLACES_TEXT_SEARCH_URL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-Goog-Api-Key", properties.googleApiKey().trim())
                    .header("X-Goog-FieldMask", FIELD_MASK)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            List<ExternalPlaceCandidate> out = parsePlacesList(root);
            if (textSearchCache.size() >= MAX_SEARCH_CACHE_ENTRIES) {
                textSearchCache.clear();
            }
            textSearchCache.put(cacheKey, new CacheEntry<>(out, now.plus(TEXT_SEARCH_CACHE_TTL)));
            log.info("Google Places Text Search '{}' returned {} places", trimmedQuery, out.size());
            return out;
        } catch (Exception ex) {
            handleProviderException("Text Search '" + trimmedQuery + "'", ex);
            return List.of();
        }
    }

    /**
     * Securely proxies a Google Place photo server-side so GOOGLE_PLACES_API_KEY is never exposed to browsers.
     * Enforces strict regex validation against SSRF and caches image bytes in RAM for 24h.
     */
    public LoadedMedia fetchPlacePhoto(String photoName, int maxWidthPx) {
        if (!isValidPhotoName(photoName)) {
            throw new IllegalArgumentException("Tham số ảnh Google không hợp lệ");
        }
        if (!properties.hasGoogleApiKey()) {
            throw new IllegalStateException("Chưa cấu hình GOOGLE_PLACES_API_KEY");
        }

        int safeWidth = Math.max(200, Math.min(maxWidthPx, 1200));
        String cacheKey = photoName + ":" + safeWidth;
        Instant now = Instant.now();
        CacheEntry<LoadedMedia> cached = photoCache.get(cacheKey);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }

        String mediaMetaUrl = GOOGLE_PLACES_API_BASE + photoName
                + "/media?maxWidthPx=" + safeWidth + "&skipHttpRedirect=true";

        JsonNode meta = restClient.get()
                .uri(mediaMetaUrl)
                .header("X-Goog-Api-Key", properties.googleApiKey().trim())
                .retrieve()
                .body(JsonNode.class);

        String photoUri = meta != null ? meta.path("photoUri").asText("").trim() : "";
        if (!isAllowedGooglePhotoUri(photoUri)) {
            throw new IllegalStateException("Không lấy được đường dẫn ảnh hợp lệ từ Google Places");
        }

        ResponseEntity<byte[]> imageResp = restClient.get()
                .uri(URI.create(photoUri))
                .retrieve()
                .toEntity(byte[].class);

        byte[] bytes = imageResp.getBody();
        if (bytes == null || bytes.length == 0) {
            throw new IllegalStateException("Ảnh trả về từ Google Places rỗng");
        }
        MediaType ct = imageResp.getHeaders().getContentType();
        String contentType = ct != null ? ct.toString() : MediaType.IMAGE_JPEG_VALUE;

        LoadedMedia loaded = new LoadedMedia(bytes, contentType);
        if (photoCache.size() >= MAX_PHOTO_CACHE_ENTRIES) {
            photoCache.clear();
        }
        photoCache.put(cacheKey, new CacheEntry<>(loaded, now.plus(PHOTO_CACHE_TTL)));
        return loaded;
    }

    /**
     * Fetches up to 5 top Google Maps reviews for a Google Place ID (cached 12h in RAM).
     */
    public List<GoogleReviewDto> fetchPlaceReviews(String googlePlaceId) {
        if (googlePlaceId == null || !SAFE_PLACE_ID_PATTERN.matcher(googlePlaceId.trim()).matches()) {
            return List.of();
        }
        String cleanId = googlePlaceId.trim();
        Instant now = Instant.now();
        CacheEntry<List<GoogleReviewDto>> cached = reviewsCache.get(cleanId);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }
        if (!isEnabled()) {
            return List.of();
        }
        if (dailyCalls.incrementAndGet() > properties.resolvedGoogleDailyLimit()) {
            log.warn("Google Places daily quota cap ({}) reached while fetching reviews.", properties.resolvedGoogleDailyLimit());
            return List.of();
        }

        try {
            JsonNode root = restClient.get()
                    .uri(GOOGLE_PLACES_API_BASE + "places/" + cleanId + "?languageCode=vi")
                    .header("X-Goog-Api-Key", properties.googleApiKey().trim())
                    .header("X-Goog-FieldMask", "reviews")
                    .retrieve()
                    .body(JsonNode.class);

            List<GoogleReviewDto> out = new ArrayList<>();
            if (root != null && root.path("reviews").isArray()) {
                for (JsonNode rev : root.path("reviews")) {
                    String authorName = rev.path("authorAttribution").path("displayName").asText("Người dùng Google").trim();
                    String avatarUrl = safeHttpsOrNull(rev.path("authorAttribution").path("photoUri").asText(""));
                    String authorUri = safeHttpsOrNull(rev.path("authorAttribution").path("uri").asText(""));
                    int rating = Math.max(1, Math.min(5, rev.path("rating").asInt(5)));
                    String relativeTime = rev.path("relativePublishTimeDescription").asText("").trim();
                    String text = rev.path("text").path("text").asText("").trim();
                    if (text.isEmpty()) {
                        text = rev.path("originalText").path("text").asText("").trim();
                    }
                    String publishTime = rev.path("publishTime").asText("").trim();
                    out.add(new GoogleReviewDto(
                            authorName,
                            avatarUrl,
                            authorUri,
                            rating,
                            relativeTime,
                            text,
                            publishTime.isEmpty() ? null : publishTime
                    ));
                    if (out.size() >= 5) {
                        break;
                    }
                }
            }

            if (reviewsCache.size() >= MAX_REVIEWS_CACHE_ENTRIES) {
                reviewsCache.clear();
            }
            reviewsCache.put(cleanId, new CacheEntry<>(out, now.plus(REVIEWS_CACHE_TTL)));
            return out;
        } catch (Exception ex) {
            handleProviderException("fetchPlaceReviews " + cleanId, ex);
            return List.of();
        }
    }

    private String safeHttpsOrNull(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        String trimmed = url.trim();
        return trimmed.startsWith("https://") && !trimmed.contains(" ") ? trimmed : null;
    }

    public static boolean isValidPhotoName(String photoName) {
        return photoName != null && SAFE_PHOTO_NAME_PATTERN.matcher(photoName.trim()).matches();
    }

    public static boolean isAllowedGooglePhotoUri(String uriStr) {
        if (uriStr == null || uriStr.isBlank()) {
            return false;
        }
        try {
            URI uri = URI.create(uriStr);
            String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
            return "https".equalsIgnoreCase(uri.getScheme())
                    && (host.endsWith(".googleusercontent.com") || host.endsWith(".googleapis.com"));
        } catch (Exception ex) {
            return false;
        }
    }

    private List<ExternalPlaceCandidate> parsePlacesList(JsonNode root) {
        if (root == null || !root.path("places").isArray()) {
            return List.of();
        }
        List<ExternalPlaceCandidate> out = new ArrayList<>();
        for (JsonNode node : root.path("places")) {
            ExternalPlaceCandidate candidate = mapGoogleNode(node);
            if (candidate != null) {
                out.add(candidate);
            }
        }
        return out;
    }

    private ExternalPlaceCandidate mapGoogleNode(JsonNode node) {
        String placeId = node.path("id").asText("").trim();
        String name = node.path("displayName").path("text").asText("").trim();
        double lat = node.path("location").path("latitude").asDouble(Double.NaN);
        double lng = node.path("location").path("longitude").asDouble(Double.NaN);
        if (placeId.isEmpty() || name.isEmpty() || Double.isNaN(lat) || Double.isNaN(lng)) {
            return null;
        }

        String primaryType = node.path("primaryType").asText("").toLowerCase(Locale.ROOT);
        PlaceCategory category = classifyGoogleType(primaryType);
        String address = node.path("formattedAddress").asText("").trim();
        if (address.isEmpty()) {
            address = "Việt Nam";
        }

        int[] priceRange = estimatePriceRange(category, node.path("priceLevel").asText(""));
        double rawRating = node.path("rating").asDouble(4.2);
        BigDecimal rating = BigDecimal.valueOf(Math.max(0.0, Math.min(5.0, rawRating)))
                .setScale(2, RoundingMode.HALF_UP);
        int reviewCount = Math.max(0, node.path("userRatingCount").asInt(10));

        String mapsUrl = node.path("googleMapsUri").asText("").trim();
        if (mapsUrl.isEmpty() || !mapsUrl.startsWith("https://")) {
            mapsUrl = buildFallbackGoogleMapsUrl(name, lat, lng);
        }

        String coverImage = extractGooglePhotoProxyPath(node);
        if (coverImage == null) {
            coverImage = LivePlaceImageResolver.resolveFallbackImage(name, category);
        }

        return new ExternalPlaceCandidate(
                providerCode(),
                placeId,
                truncate(name, 200),
                category,
                lat,
                lng,
                address,
                extractDistrictFromAddress(address),
                extractProvinceFromAddress(address),
                priceRange[0],
                priceRange[1],
                category == PlaceCategory.SCENIC ? 20000 : 0,
                5000,
                mapsUrl,
                coverImage,
                rating,
                reviewCount
        );
    }

    private String extractGooglePhotoProxyPath(JsonNode node) {
        JsonNode photos = node.path("photos");
        if (photos.isArray() && !photos.isEmpty()) {
            String photoName = photos.get(0).path("name").asText("").trim();
            if (isValidPhotoName(photoName)) {
                return "/api/places/google-photo?name=" + photoName;
            }
        }
        return null;
    }

    private PlaceCategory classifyGoogleType(String type) {
        if (type.contains("cafe") || type.contains("coffee") || type.contains("tea") || type.contains("bar")) {
            return PlaceCategory.DRINK;
        }
        if (type.contains("park") || type.contains("museum") || type.contains("tourist") || type.contains("attraction") || type.contains("landmark")) {
            return PlaceCategory.SCENIC;
        }
        return PlaceCategory.FOOD;
    }

    private int[] estimatePriceRange(PlaceCategory category, String priceLevel) {
        return switch (priceLevel) {
            case "PRICE_LEVEL_FREE" -> new int[]{0, 20000};
            case "PRICE_LEVEL_INEXPENSIVE" -> category == PlaceCategory.DRINK ? new int[]{25000, 50000} : new int[]{35000, 75000};
            case "PRICE_LEVEL_EXPENSIVE" -> new int[]{180000, 380000};
            case "PRICE_LEVEL_VERY_EXPENSIVE" -> new int[]{350000, 700000};
            default -> switch (category) {
                case DRINK -> new int[]{35000, 75000};
                case SCENIC -> new int[]{0, 50000};
                case FOOD -> new int[]{50000, 150000};
            };
        };
    }

    private String extractDistrictFromAddress(String address) {
        String[] parts = address.split(",");
        if (parts.length >= 3) {
            return truncate(parts[parts.length - 3].trim(), 100);
        }
        return null;
    }

    private String extractProvinceFromAddress(String address) {
        String[] parts = address.split(",");
        if (parts.length >= 2) {
            String candidate = parts[parts.length - 2].trim();
            if (!candidate.equalsIgnoreCase("Việt Nam") && !candidate.equalsIgnoreCase("Vietnam")) {
                return truncate(candidate, 100);
            }
        }
        return null;
    }

    private String buildFallbackGoogleMapsUrl(String name, double lat, double lng) {
        String encoded = URLEncoder.encode(name, StandardCharsets.UTF_8);
        return String.format(Locale.US, "https://www.google.com/maps/search/?api=1&query=%s&center=%.6f,%.6f", encoded, lat, lng);
    }

    private void resetQuotaIfNewDay() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate previous = quotaDay.get();
        if (!today.equals(previous) && quotaDay.compareAndSet(previous, today)) {
            dailyCalls.set(0);
        }
    }

    private String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    private record CacheEntry<T>(T value, Instant expiresAt) {
    }
}
