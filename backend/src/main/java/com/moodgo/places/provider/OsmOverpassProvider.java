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

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
@Order(2)
public class OsmOverpassProvider implements ExternalPlaceProvider {

    private static final String OVERPASS_URL = "https://overpass-api.de/api/interpreter";
    private static final String NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
    private static final String USER_AGENT = "MoodGo/1.0 (Vietnam Lifestyle Assistant)";
    private static final Duration TEXT_SEARCH_TTL = Duration.ofMinutes(15);
    private static final int MAX_SEARCH_CACHE = 200;

    private final PlacesProviderProperties properties;
    private final RestClient restClient;
    private final ConcurrentHashMap<String, CacheEntry<List<ExternalPlaceCandidate>>> textSearchCache = new ConcurrentHashMap<>();

    public OsmOverpassProvider(PlacesProviderProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(5000);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader("User-Agent", USER_AGENT)
                .build();
    }

    @Override
    public String providerCode() {
        return "OSM_OVERPASS";
    }

    @Override
    public boolean isEnabled() {
        return properties.isOsmEnabled();
    }

    @Override
    public List<ExternalPlaceCandidate> searchNearby(double latitude, double longitude, double radiusMeters, int maxResults) {
        if (!isEnabled()) {
            return List.of();
        }
        int clampedRadius = (int) Math.max(800, Math.min(radiusMeters, 8000));
        int clampedLimit = Math.max(10, Math.min(maxResults, 35));

        String ql = String.format(Locale.US, """
                [out:json][timeout:4];
                (
                  node["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|food_court)$"]["name"](around:%d,%.5f,%.5f);
                  node["tourism"~"^(attraction|viewpoint|museum|gallery|theme_park)$"]["name"](around:%d,%.5f,%.5f);
                  way["leisure"~"^(park|garden)$"]["name"](around:%d,%.5f,%.5f);
                );
                out center %d;
                """, clampedRadius, latitude, longitude, clampedRadius, latitude, longitude, clampedRadius, latitude, longitude, clampedLimit);

        try {
            String formBody = "data=" + URLEncoder.encode(ql, StandardCharsets.UTF_8);
            JsonNode root = restClient.post()
                    .uri(OVERPASS_URL)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(formBody)
                    .retrieve()
                    .body(JsonNode.class);

            if (root == null || !root.path("elements").isArray()) {
                return List.of();
            }

            List<ExternalPlaceCandidate> out = new ArrayList<>();
            for (JsonNode el : root.path("elements")) {
                ExternalPlaceCandidate candidate = mapOsmElement(el);
                if (candidate != null) {
                    out.add(candidate);
                }
            }
            log.info("OSM Overpass synced {} places near {},{}", out.size(), latitude, longitude);
            return out;
        } catch (Exception ex) {
            log.warn("OSM Overpass search failed near {},{}: {}", latitude, longitude, ex.getMessage());
            return List.of();
        }
    }

    /**
     * 0 VND nationwide Vietnam text search via OpenStreetMap Nominatim (no credit card / API key needed).
     * Automatically pulls real Wikipedia/Wikimedia photos when linked in OSM extratags.
     */
    public List<ExternalPlaceCandidate> searchByText(
            String query,
            double latitude,
            double longitude,
            int maxResults
    ) {
        if (!isEnabled() || query == null || query.isBlank()) {
            return List.of();
        }
        String trimmed = query.trim();
        String cacheKey = trimmed.toLowerCase(Locale.ROOT)
                + "@" + String.format(Locale.US, "%.1f:%.1f", latitude, longitude);
        Instant now = Instant.now();
        CacheEntry<List<ExternalPlaceCandidate>> cached = textSearchCache.get(cacheKey);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }

        int safeLimit = Math.max(5, Math.min(maxResults, 12));
        String encoded = URLEncoder.encode(trimmed, StandardCharsets.UTF_8);
        String viewbox = String.format(Locale.US, "%.4f,%.4f,%.4f,%.4f",
                longitude - 0.25, latitude + 0.25, longitude + 0.25, latitude - 0.25);

        String url = NOMINATIM_SEARCH_URL
                + "?format=jsonv2&countrycodes=vn&addressdetails=1&extratags=1&accept-language=vi"
                + "&limit=" + safeLimit
                + "&viewbox=" + viewbox
                + "&q=" + encoded;

        try {
            JsonNode results = restClient.get()
                    .uri(url)
                    .header("Accept", "application/json")
                    .retrieve()
                    .body(JsonNode.class);

            List<ExternalPlaceCandidate> out = new ArrayList<>();
            if (results != null && results.isArray()) {
                for (JsonNode item : results) {
                    ExternalPlaceCandidate candidate = mapNominatimPlace(item);
                    if (candidate != null) {
                        out.add(candidate);
                    }
                }
            }

            if (textSearchCache.size() >= MAX_SEARCH_CACHE) {
                textSearchCache.clear();
            }
            textSearchCache.put(cacheKey, new CacheEntry<>(out, now.plus(TEXT_SEARCH_TTL)));
            log.info("OSM Nominatim text search '{}' returned {} places", trimmed, out.size());
            return out;
        } catch (Exception ex) {
            log.warn("OSM Nominatim text search '{}' failed: {}", trimmed, ex.getMessage());
            return List.of();
        }
    }

    private ExternalPlaceCandidate mapNominatimPlace(JsonNode item) {
        String name = item.path("name").asText("").trim();
        String displayName = item.path("display_name").asText("").trim();
        if (name.isEmpty()) {
            if (displayName.isEmpty()) return null;
            name = displayName.split(",")[0].trim();
        }
        double lat = item.path("lat").asDouble(Double.NaN);
        double lng = item.path("lon").asDouble(Double.NaN);
        if (Double.isNaN(lat) || Double.isNaN(lng)) {
            return null;
        }

        String osmType = item.path("osm_type").asText("node");
        String osmId = item.path("osm_id").asText("");
        if (osmId.isEmpty()) {
            return null;
        }

        String categoryStr = item.path("category").asText("").toLowerCase(Locale.ROOT);
        String typeStr = item.path("type").asText("").toLowerCase(Locale.ROOT);
        PlaceCategory category = classifyNominatimType(categoryStr, typeStr, name);

        JsonNode addr = item.path("address");
        String district = nonBlankOrNull(
                addr.path("city_district").asText(""),
                addr.path("suburb").asText(""),
                addr.path("county").asText("")
        );
        String province = nonBlankOrNull(
                addr.path("city").asText(""),
                addr.path("state").asText(""),
                addr.path("province").asText("")
        );

        String realImage = resolveWikimediaOrOsmImage(item.path("extratags"));
        if (realImage == null) {
            realImage = LivePlaceImageResolver.resolveFallbackImage(name, category);
        }

        int minPrice = switch (category) {
            case DRINK -> 30000;
            case SCENIC -> 0;
            case FOOD -> 45000;
        };
        int maxPrice = switch (category) {
            case DRINK -> 70000;
            case SCENIC -> 40000;
            case FOOD -> 140000;
        };

        String encodedName = URLEncoder.encode(name, StandardCharsets.UTF_8);
        String mapsUrl = String.format(Locale.US,
                "https://www.google.com/maps/search/?api=1&query=%s+%.6f,%.6f", encodedName, lat, lng);

        return new ExternalPlaceCandidate(
                providerCode(),
                osmType + ":" + osmId,
                name.length() <= 200 ? name : name.substring(0, 200),
                category,
                lat,
                lng,
                displayName.isEmpty() ? "Việt Nam" : displayName,
                district,
                province,
                minPrice,
                maxPrice,
                category == PlaceCategory.SCENIC ? 10000 : 0,
                5000,
                mapsUrl,
                realImage,
                BigDecimal.valueOf(4.30),
                18
        );
    }

    private ExternalPlaceCandidate mapOsmElement(JsonNode el) {
        JsonNode tags = el.path("tags");
        String name = tags.path("name").asText("").trim();
        if (name.isEmpty()) {
            return null;
        }

        double lat = el.has("lat") ? el.path("lat").asDouble(Double.NaN) : el.path("center").path("lat").asDouble(Double.NaN);
        double lng = el.has("lon") ? el.path("lon").asDouble(Double.NaN) : el.path("center").path("lon").asDouble(Double.NaN);
        if (Double.isNaN(lat) || Double.isNaN(lng)) {
            return null;
        }

        String id = el.path("type").asText("node") + ":" + el.path("id").asText("");
        PlaceCategory category = classifyOsmTags(tags);
        String address = buildOsmAddress(tags);
        String district = nonBlankOrNull(tags.path("addr:district").asText(""), tags.path("addr:suburb").asText(""));
        String province = nonBlankOrNull(tags.path("addr:city").asText(""), tags.path("addr:province").asText(""));

        String realImage = resolveWikimediaOrOsmImage(tags);
        if (realImage == null) {
            realImage = LivePlaceImageResolver.resolveFallbackImage(name, category);
        }

        int minPrice = switch (category) {
            case DRINK -> 30000;
            case SCENIC -> 0;
            case FOOD -> 45000;
        };
        int maxPrice = switch (category) {
            case DRINK -> 70000;
            case SCENIC -> 40000;
            case FOOD -> 140000;
        };

        String encodedName = URLEncoder.encode(name, StandardCharsets.UTF_8);
        String mapsUrl = String.format(Locale.US, "https://www.google.com/maps/search/?api=1&query=%s+%.6f,%.6f", encodedName, lat, lng);

        return new ExternalPlaceCandidate(
                providerCode(),
                id,
                name.length() <= 200 ? name : name.substring(0, 200),
                category,
                lat,
                lng,
                address,
                district,
                province,
                minPrice,
                maxPrice,
                category == PlaceCategory.SCENIC ? 10000 : 0,
                5000,
                mapsUrl,
                realImage,
                BigDecimal.valueOf(4.20),
                12
        );
    }

    /**
     * Resolves a real photograph directly from Wikimedia Commons / Wikipedia if tagged on OSM (0 VND).
     */
    private String resolveWikimediaOrOsmImage(JsonNode tags) {
        if (tags == null || tags.isMissingNode()) {
            return null;
        }
        String directImage = tags.path("image").asText("").trim();
        if (directImage.startsWith("https://upload.wikimedia.org/") && !directImage.contains(" ")) {
            return directImage;
        }
        String wikiTag = tags.path("wikipedia").asText("").trim();
        if (wikiTag.contains(":")) {
            String[] parts = wikiTag.split(":", 2);
            String lang = parts[0].trim().toLowerCase(Locale.ROOT);
            String title = parts[1].trim();
            if (("vi".equals(lang) || "en".equals(lang)) && !title.isEmpty()) {
                try {
                    String encodedTitle = URLEncoder.encode(title.replace(' ', '_'), StandardCharsets.UTF_8);
                    JsonNode summary = restClient.get()
                            .uri("https://" + lang + ".wikipedia.org/api/rest_v1/page/summary/" + encodedTitle)
                            .retrieve()
                            .body(JsonNode.class);
                    String thumb = summary != null ? summary.path("thumbnail").path("source").asText("").trim() : "";
                    if (thumb.startsWith("https://upload.wikimedia.org/")) {
                        return thumb;
                    }
                } catch (Exception ignored) {
                    // Fallback gracefully
                }
            }
        }
        return null;
    }

    private PlaceCategory classifyNominatimType(String category, String type, String name) {
        String lowerName = name.toLowerCase(Locale.ROOT);
        if (type.contains("cafe") || type.contains("coffee") || type.contains("bar") || type.contains("pub")
                || lowerName.contains("coffee") || lowerName.contains("cà phê") || lowerName.contains("trà sữa")) {
            return PlaceCategory.DRINK;
        }
        if ("tourism".equals(category) || "leisure".equals(category) || "historic".equals(category)
                || type.contains("park") || type.contains("museum") || type.contains("attraction")) {
            return PlaceCategory.SCENIC;
        }
        return PlaceCategory.FOOD;
    }

    private PlaceCategory classifyOsmTags(JsonNode tags) {
        String amenity = tags.path("amenity").asText("").toLowerCase(Locale.ROOT);
        String tourism = tags.path("tourism").asText("").toLowerCase(Locale.ROOT);
        String leisure = tags.path("leisure").asText("").toLowerCase(Locale.ROOT);

        if ("cafe".equals(amenity) || "bar".equals(amenity) || "pub".equals(amenity) || "ice_cream".equals(amenity)) {
            return PlaceCategory.DRINK;
        }
        if (!tourism.isEmpty() || !leisure.isEmpty()) {
            return PlaceCategory.SCENIC;
        }
        return PlaceCategory.FOOD;
    }

    private String buildOsmAddress(JsonNode tags) {
        String full = tags.path("addr:full").asText("").trim();
        if (!full.isEmpty()) {
            return full;
        }
        List<String> parts = new ArrayList<>();
        String house = tags.path("addr:housenumber").asText("").trim();
        String street = tags.path("addr:street").asText("").trim();
        if (!house.isEmpty() && !street.isEmpty()) {
            parts.add(house + " " + street);
        } else if (!street.isEmpty()) {
            parts.add(street);
        }
        String suburb = tags.path("addr:suburb").asText("").trim();
        String district = tags.path("addr:district").asText("").trim();
        String city = tags.path("addr:city").asText("").trim();
        if (!suburb.isEmpty()) parts.add(suburb);
        if (!district.isEmpty() && !district.equalsIgnoreCase(suburb)) parts.add(district);
        if (!city.isEmpty()) parts.add(city);
        return parts.isEmpty() ? "Việt Nam" : String.join(", ", parts);
    }

    private String nonBlankOrNull(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return null;
    }

    private record CacheEntry<T>(T value, Instant expiresAt) {
    }
}
