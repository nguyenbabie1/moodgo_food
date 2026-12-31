package com.moodgo.places.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.moodgo.config.PlacesProviderProperties;
import com.moodgo.places.entity.PlaceCategory;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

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

/**
 * Serper.dev Google Maps provider (2,500 free queries on signup, no credit card required).
 * Returns real Google Maps venues, ratings, CID links, and real Google Maps venue photos.
 */
@Slf4j
@Component
@Order(0)
public class SerperMapsProvider implements ExternalPlaceProvider {

    public static final String PROVIDER_CODE = "SERPER_MAPS";

    private static final String SERPER_MAPS_URL = "https://google.serper.dev/maps";
    private static final String SERPER_IMAGES_URL = "https://google.serper.dev/images";
    private static final List<String> BLOCKED_IMAGE_HOSTS = List.of(
            "unsplash.com", "pexels.com", "pixabay.com", "shutterstock.com",
            "istockphoto.com", "freepik.com", "vecteezy.com", "depositphotos.com",
            "lookaside.fbsbx.com", "lookaside.instagram.com", "fbcdn.net"
    );
    private static final Duration TEXT_SEARCH_TTL = Duration.ofMinutes(15);
    private static final int MAX_SEARCH_CACHE = 200;
    private static final Pattern GOOGLE_THUMB_SIZE_PATTERN = Pattern.compile("=(?:w\\d+-h\\d+|s\\d+)[^&\\s]*$");
    private static final Pattern DRINK_WORD_PATTERN = Pattern.compile(
            "(?:^|[\\s,./()\\-])(cafe|coffee|tea|bar|pub|lounge|bakery|boba)(?:$|[\\s,./()\\-])"
    );

    private final PlacesProviderProperties properties;
    private final RestClient restClient;
    private final AtomicReference<LocalDate> quotaDay = new AtomicReference<>(LocalDate.now(ZoneOffset.UTC));
    private final AtomicInteger dailyCalls = new AtomicInteger(0);
    private final AtomicReference<Instant> errorBackoffUntil = new AtomicReference<>(Instant.EPOCH);
    private final ConcurrentHashMap<String, CacheEntry<List<ExternalPlaceCandidate>>> textSearchCache = new ConcurrentHashMap<>();

    public SerperMapsProvider(PlacesProviderProperties properties) {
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
        return PROVIDER_CODE;
    }

    @Override
    public boolean isEnabled() {
        if (!properties.hasSerperApiKey()) {
            return false;
        }
        if (Instant.now().isBefore(errorBackoffUntil.get())) {
            return false;
        }
        resetQuotaIfNewDay();
        return dailyCalls.get() < properties.resolvedSerperDailyLimit();
    }

    @Override
    public List<ExternalPlaceCandidate> searchNearby(double latitude, double longitude, double radiusMeters, int maxResults) {
        if (!isEnabled()) {
            return List.of();
        }
        int perCategory = Math.max(4, Math.min(7, maxResults / 3 + 1));
        List<ExternalPlaceCandidate> combined = new ArrayList<>();
        java.util.Set<String> seenIds = new java.util.HashSet<>();

        String[] categoryQueries = {
                "quán ăn ngon",
                "quán cà phê",
                "địa điểm tham quan công viên"
        };
        int[] imageEnrichBudget = {12};
        for (String q : categoryQueries) {
            if (!isEnabled()) {
                break;
            }
            List<ExternalPlaceCandidate> batch = querySerperMaps(q, latitude, longitude, perCategory, false, imageEnrichBudget);
            for (ExternalPlaceCandidate c : batch) {
                if (seenIds.add(c.externalPlaceId())) {
                    combined.add(c);
                }
            }
        }
        return combined;
    }

    public List<ExternalPlaceCandidate> searchByText(
            String query,
            double latitude,
            double longitude,
            int maxResults
    ) {
        if (query == null || query.isBlank()) {
            return List.of();
        }
        int[] imageEnrichBudget = {8};
        return querySerperMaps(query.trim(), latitude, longitude, maxResults, true, imageEnrichBudget);
    }

    /**
     * Fast 1-credit real venue photo lookup via Serper /images using a concise
     * (name + district/city) query, prioritizing googleusercontent.com (Google Maps photos).
     */
    public ExternalPlaceCandidate findBestRealPhotoMatch(
            String name,
            String address,
            double latitude,
            double longitude
    ) {
        if (name == null || name.isBlank() || !isEnabled()) {
            return null;
        }
        String conciseLocation = buildConciseLocation(address);
        String primaryQuery = conciseLocation != null
                ? name.trim() + " " + conciseLocation
                : name.trim();

        String imageUrl = searchRealVenueImage(primaryQuery);
        if (imageUrl == null && conciseLocation != null && isEnabled()) {
            imageUrl = searchRealVenueImage(name.trim());
        }
        if (imageUrl == null) {
            return null;
        }

        return new ExternalPlaceCandidate(
                PROVIDER_CODE,
                "serper_img_" + Math.abs(primaryQuery.hashCode()),
                truncate(name.trim(), 200),
                PlaceCategory.FOOD,
                latitude,
                longitude,
                address != null ? address.trim() : "Việt Nam",
                extractDistrictFromAddress(address != null ? address : ""),
                extractProvinceFromAddress(address != null ? address : ""),
                50000,
                150000,
                0,
                5000,
                null,
                imageUrl,
                BigDecimal.valueOf(4.30).setScale(2, RoundingMode.HALF_UP),
                10
        );
    }

    private String buildConciseLocation(String address) {
        if (address == null || address.isBlank()) {
            return null;
        }
        String district = extractDistrictFromAddress(address);
        String province = extractProvinceFromAddress(address);
        if (district != null && province != null && !district.equalsIgnoreCase(province)) {
            return district + " " + province;
        }
        if (district != null) {
            return district;
        }
        return province;
    }

    private String searchRealVenueImage(String query) {
        if (query == null || query.isBlank() || !isEnabled()) {
            return null;
        }
        if (dailyCalls.incrementAndGet() > properties.resolvedSerperDailyLimit()) {
            log.warn("Serper daily quota cap ({}) reached during image lookup.", properties.resolvedSerperDailyLimit());
            return null;
        }

        Map<String, Object> body = Map.of(
                "q", query,
                "gl", "vn",
                "hl", "vi",
                "num", 6
        );
        try {
            JsonNode root = restClient.post()
                    .uri(SERPER_IMAGES_URL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-API-KEY", properties.serperApiKey().trim())
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            if (root == null || !root.path("images").isArray()) {
                return null;
            }
            String firstCleanFallback = null;
            for (JsonNode img : root.path("images")) {
                String candidateUrl = upgradeGoogleThumbnailUrl(firstNonBlank(
                        img.path("imageUrl").asText(""),
                        img.path("thumbnailUrl").asText("")
                ));
                if (!isRealVenuePhoto(candidateUrl) || isBlockedImageHost(candidateUrl)) {
                    continue;
                }
                if (isGoogleUserContentHost(candidateUrl)) {
                    return candidateUrl;
                }
                if (firstCleanFallback == null) {
                    firstCleanFallback = candidateUrl;
                }
            }
            return firstCleanFallback;
        } catch (Exception ex) {
            applyErrorBackoffIfNeeded(ex);
            log.warn("Serper Images lookup for '{}' failed: {}", query, ex.getMessage());
            return null;
        }
    }

    private void applyErrorBackoffIfNeeded(Exception ex) {
        if (ex instanceof RestClientResponseException rcre) {
            int code = rcre.getStatusCode().value();
            if (code == 401 || code == 403 || code == 429) {
                errorBackoffUntil.set(Instant.now().plus(Duration.ofMinutes(30)));
            }
            return;
        }
        String msg = ex.getMessage() != null ? ex.getMessage() : "";
        if (msg.contains("401") || msg.contains("403") || msg.contains("429")) {
            errorBackoffUntil.set(Instant.now().plus(Duration.ofMinutes(30)));
        }
    }

    private static boolean isBlockedImageHost(String url) {
        if (url == null || url.isBlank()) {
            return true;
        }
        try {
            String host = URI.create(url).getHost();
            if (host == null || host.isBlank()) {
                return true;
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            for (String blocked : BLOCKED_IMAGE_HOSTS) {
                if (lowerHost.equals(blocked) || lowerHost.endsWith("." + blocked)) {
                    return true;
                }
            }
            return false;
        } catch (IllegalArgumentException ex) {
            return true;
        }
    }

    private static boolean isGoogleUserContentHost(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        try {
            String host = URI.create(url).getHost();
            if (host == null) {
                return false;
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            return lowerHost.equals("googleusercontent.com") || lowerHost.endsWith(".googleusercontent.com");
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    public static double haversineMeters(double lat1, double lng1, double lat2, double lng2) {
        double earthRadiusM = 6371000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return earthRadiusM * 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
    }

    public static boolean isRealVenuePhoto(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        String trimmed = url.trim();
        if (trimmed.length() > 500 || trimmed.chars().anyMatch(Character::isWhitespace)) {
            return false;
        }
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("/api/places/google-photo") || lower.startsWith("/api/media/")) {
            return true;
        }
        try {
            URI uri = URI.create(trimmed);
            if (!"https".equalsIgnoreCase(uri.getScheme())) {
                return false;
            }
            String host = uri.getHost();
            if (host == null || host.isBlank()) {
                return false;
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            return !lowerHost.equals("images.unsplash.com") && !lowerHost.endsWith(".unsplash.com");
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private List<ExternalPlaceCandidate> querySerperMaps(
            String query,
            double latitude,
            double longitude,
            int maxResults,
            boolean useTextCache,
            int[] imageEnrichBudget
    ) {
        if (!isEnabled()) {
            return List.of();
        }

        String cacheKey = query.toLowerCase(Locale.ROOT)
                + "@" + String.format(Locale.US, "%.2f:%.2f", latitude, longitude);
        Instant now = Instant.now();
        if (useTextCache) {
            CacheEntry<List<ExternalPlaceCandidate>> cached = textSearchCache.get(cacheKey);
            if (cached != null && now.isBefore(cached.expiresAt())) {
                return cached.value();
            }
        }

        if (dailyCalls.incrementAndGet() > properties.resolvedSerperDailyLimit()) {
            log.warn("Serper Maps daily quota cap ({}) reached.", properties.resolvedSerperDailyLimit());
            return List.of();
        }

        String ll = String.format(Locale.US, "@%.6f,%.6f,14z", latitude, longitude);
        Map<String, Object> body = Map.of(
                "q", query,
                "ll", ll,
                "gl", "vn",
                "hl", "vi"
        );

        try {
            JsonNode root = restClient.post()
                    .uri(SERPER_MAPS_URL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-API-KEY", properties.serperApiKey().trim())
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            List<ExternalPlaceCandidate> out = new ArrayList<>();
            if (root != null && root.path("places").isArray()) {
                int limit = Math.max(5, Math.min(maxResults, 20));
                for (JsonNode node : root.path("places")) {
                    ExternalPlaceCandidate candidate = mapSerperNode(node, imageEnrichBudget);
                    if (candidate != null) {
                        out.add(candidate);
                    }
                    if (out.size() >= limit) {
                        break;
                    }
                }
            }

            if (useTextCache) {
                if (textSearchCache.size() >= MAX_SEARCH_CACHE) {
                    textSearchCache.clear();
                }
                textSearchCache.put(cacheKey, new CacheEntry<>(out, now.plus(TEXT_SEARCH_TTL)));
            }
            log.info("Serper Google Maps query '{}' at {} returned {} real places", query, ll, out.size());
            return out;
        } catch (Exception ex) {
            applyErrorBackoffIfNeeded(ex);
            log.warn("Serper Google Maps query '{}' failed: {}", query, ex.getMessage());
            return List.of();
        }
    }

    private ExternalPlaceCandidate mapSerperNode(JsonNode node, int[] imageEnrichBudget) {
        String title = node.path("title").asText("").trim();
        double lat = node.path("latitude").asDouble(Double.NaN);
        double lng = node.path("longitude").asDouble(Double.NaN);
        if (title.isEmpty() || Double.isNaN(lat) || Double.isNaN(lng)) {
            return null;
        }

        String externalId = firstNonBlank(
                node.path("placeId").asText(""),
                node.path("cid").asText(""),
                node.path("fid").asText("")
        );
        if (externalId.isEmpty()) {
            externalId = String.format(Locale.US, "serper_%.5f_%.5f", lat, lng);
        }

        String typeStr = node.path("type").asText("").toLowerCase(Locale.ROOT);
        PlaceCategory category = classifySerperType(typeStr, title);
        String address = node.path("address").asText("").trim();
        if (address.isEmpty()) {
            address = "Việt Nam";
        }

        double rawRating = node.path("rating").asDouble(4.3);
        BigDecimal rating = BigDecimal.valueOf(Math.max(0.0, Math.min(5.0, rawRating)))
                .setScale(2, RoundingMode.HALF_UP);
        int reviewCount = Math.max(0, node.path("ratingCount").asInt(20));

        String cid = node.path("cid").asText("").trim();
        String mapsUrl = !cid.isEmpty() && cid.matches("^\\d+$")
                ? "https://www.google.com/maps?cid=" + cid
                : buildSearchGoogleMapsUrl(title, lat, lng);

        String rawPhoto = firstNonBlank(
                node.path("thumbnailUrl").asText(""),
                node.path("imageUrl").asText(""),
                node.path("thumbnail").asText("")
        );
        String realPhoto = upgradeGoogleThumbnailUrl(rawPhoto);
        if (!isRealVenuePhoto(realPhoto) || isBlockedImageHost(realPhoto)) {
            realPhoto = null;
        }
        if (realPhoto == null && imageEnrichBudget != null && imageEnrichBudget.length > 0 && imageEnrichBudget[0] > 0) {
            imageEnrichBudget[0]--;
            String loc = buildConciseLocation(address);
            String imgQuery = loc != null ? title + " " + loc : title;
            realPhoto = searchRealVenueImage(imgQuery);
        }
        if (realPhoto == null) {
            realPhoto = LivePlaceImageResolver.resolveFallbackImage(title, category);
        }

        int minPrice = switch (category) {
            case DRINK -> 35000;
            case SCENIC -> 0;
            case FOOD -> 50000;
        };
        int maxPrice = switch (category) {
            case DRINK -> 75000;
            case SCENIC -> 50000;
            case FOOD -> 160000;
        };

        return new ExternalPlaceCandidate(
                PROVIDER_CODE,
                truncate(externalId, 160),
                truncate(title, 200),
                category,
                lat,
                lng,
                address,
                extractDistrictFromAddress(address),
                extractProvinceFromAddress(address),
                minPrice,
                maxPrice,
                category == PlaceCategory.SCENIC ? 20000 : 0,
                5000,
                mapsUrl,
                realPhoto,
                rating,
                reviewCount
        );
    }

    /**
     * Upgrades small Google Maps thumbnails (=w80-h92-...) to crisp 800x600 HD photos.
     */
    public static String upgradeGoogleThumbnailUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.length() > 500 || trimmed.chars().anyMatch(Character::isWhitespace)) {
            return null;
        }
        try {
            URI uri = URI.create(trimmed);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || host.isBlank()) {
                return null;
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            if (lowerHost.equals("googleusercontent.com") || lowerHost.endsWith(".googleusercontent.com")) {
                String upgraded = GOOGLE_THUMB_SIZE_PATTERN.matcher(trimmed).replaceFirst("=w800-h600-k-no");
                return upgraded.length() <= 500 ? upgraded : null;
            }
            return trimmed;
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private PlaceCategory classifySerperType(String type, String title) {
        String combined = (type + " " + title).toLowerCase(Locale.ROOT);
        if (combined.contains("cà phê") || combined.contains("trà sữa") || combined.contains("tiệm trà")
                || combined.contains("trà chanh") || combined.contains("coffee shop")
                || DRINK_WORD_PATTERN.matcher(combined).find()) {
            return PlaceCategory.DRINK;
        }
        if (combined.contains("công viên") || combined.contains("bảo tàng")
                || combined.contains("chùa") || combined.contains("đền")
                || combined.contains("di tích") || combined.contains("du lịch")
                || combined.contains("park") || combined.contains("museum") || combined.contains("attraction")) {
            return PlaceCategory.SCENIC;
        }
        return PlaceCategory.FOOD;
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

    private String buildSearchGoogleMapsUrl(String name, double lat, double lng) {
        String encoded = URLEncoder.encode(name, StandardCharsets.UTF_8);
        return String.format(Locale.US, "https://www.google.com/maps/search/?api=1&query=%s+%.6f,%.6f", encoded, lat, lng);
    }

    private void resetQuotaIfNewDay() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate previous = quotaDay.get();
        if (!today.equals(previous) && quotaDay.compareAndSet(previous, today)) {
            dailyCalls.set(0);
        }
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return "";
    }

    private String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    private record CacheEntry<T>(T value, Instant expiresAt) {
    }
}
