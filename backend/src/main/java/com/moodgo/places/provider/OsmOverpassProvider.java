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
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Slf4j
@Component
@Order(2)
public class OsmOverpassProvider implements ExternalPlaceProvider {

    private static final String OVERPASS_URL = "https://overpass-api.de/api/interpreter";
    private static final String USER_AGENT = "MoodGo/1.0 (Vietnam Lifestyle Assistant)";

    private final PlacesProviderProperties properties;
    private final RestClient restClient;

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
                LivePlaceImageResolver.resolveFallbackImage(name, category),
                BigDecimal.valueOf(4.20),
                12
        );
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
}
