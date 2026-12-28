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
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

@Slf4j
@Component
@Order(1)
public class GooglePlacesProvider implements ExternalPlaceProvider {

    private static final String GOOGLE_PLACES_NEARBY_URL = "https://places.googleapis.com/v1/places:searchNearby";
    private static final String FIELD_MASK =
            "places.id,places.displayName,places.formattedAddress,places.location,"
                    + "places.rating,places.userRatingCount,places.primaryType,places.googleMapsUri,places.priceLevel";
    private static final List<String> INCLUDED_TYPES = List.of(
            "restaurant", "cafe", "coffee_shop", "vietnamese_restaurant",
            "bakery", "tea_house", "bar", "tourist_attraction", "park", "museum"
    );

    private final PlacesProviderProperties properties;
    private final RestClient restClient;
    private final AtomicReference<LocalDate> quotaDay = new AtomicReference<>(LocalDate.now(ZoneOffset.UTC));
    private final AtomicInteger dailyCalls = new AtomicInteger(0);

    public GooglePlacesProvider(PlacesProviderProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(4500);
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
        resetQuotaIfNewDay();
        return dailyCalls.get() < properties.resolvedGoogleDailyLimit();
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
            log.info("Google Places synced {} places near {},{}", out.size(), latitude, longitude);
            return out;
        } catch (Exception ex) {
            log.warn("Google Places Nearby search failed near {},{}: {}", latitude, longitude, ex.getMessage());
            return List.of();
        }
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
                LivePlaceImageResolver.resolveFallbackImage(name, category),
                rating,
                reviewCount
        );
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
}
