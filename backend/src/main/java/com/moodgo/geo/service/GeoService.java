package com.moodgo.geo.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.moodgo.geo.dto.GeoLocationDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
public class GeoService {

    private static final String NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org";
    private static final String USER_AGENT = "MoodGo/1.0 (Vietnam Lifestyle Assistant)";
    private static final Duration REVERSE_CACHE_TTL = Duration.ofHours(24);
    private static final Duration SEARCH_CACHE_TTL = Duration.ofHours(6);
    private static final int MAX_CACHE_SIZE = 500;

    private static final List<GeoLocationDto> VIETNAM_MAJOR_CITIES = List.of(
            new GeoLocationDto("Hà Nội, Việt Nam", "Hà Nội", "Hoàn Kiếm", "Hà Nội", 21.0285, 105.8542),
            new GeoLocationDto("TP. Hồ Chí Minh, Việt Nam", "TP. Hồ Chí Minh", "Quận 1", "TP. Hồ Chí Minh", 10.7769, 106.7009),
            new GeoLocationDto("Đà Nẵng, Việt Nam", "Đà Nẵng", "Hải Châu", "Đà Nẵng", 16.0544, 108.2022),
            new GeoLocationDto("Hải Phòng, Việt Nam", "Hải Phòng", "Hồng Bàng", "Hải Phòng", 20.8449, 106.6881),
            new GeoLocationDto("Cần Thơ, Việt Nam", "Cần Thơ", "Ninh Kiều", "Cần Thơ", 10.0452, 105.7469),
            new GeoLocationDto("Huế, Thừa Thiên Huế", "Huế", "TP. Huế", "Thừa Thiên Huế", 16.4637, 107.5909),
            new GeoLocationDto("Nha Trang, Khánh Hòa", "Nha Trang", "TP. Nha Trang", "Khánh Hòa", 12.2388, 109.1967),
            new GeoLocationDto("Đà Lạt, Lâm Đồng", "Đà Lạt", "TP. Đà Lạt", "Lâm Đồng", 11.9404, 108.4583),
            new GeoLocationDto("Vũng Tàu, Bà Rịa - Vũng Tàu", "Vũng Tàu", "TP. Vũng Tàu", "Bà Rịa - Vũng Tàu", 10.3460, 107.0843),
            new GeoLocationDto("Hội An, Quảng Nam", "Hội An", "TP. Hội An", "Quảng Nam", 15.8801, 108.3380),
            new GeoLocationDto("Hạ Long, Quảng Ninh", "Hạ Long", "TP. Hạ Long", "Quảng Ninh", 20.9599, 107.0425),
            new GeoLocationDto("Phú Quốc, Kiên Giang", "Phú Quốc", "TP. Phú Quốc", "Kiên Giang", 10.2270, 103.9633),
            new GeoLocationDto("Quy Nhơn, Bình Định", "Quy Nhơn", "TP. Quy Nhơn", "Bình Định", 13.7830, 109.2197),
            new GeoLocationDto("Vinh, Nghệ An", "Vinh", "TP. Vinh", "Nghệ An", 18.6796, 105.6813),
            new GeoLocationDto("Buôn Ma Thuột, Đắk Lắk", "Buôn Ma Thuột", "TP. Buôn Ma Thuột", "Đắk Lắk", 12.6667, 108.0500),
            new GeoLocationDto("Thanh Hóa, Việt Nam", "Thanh Hóa", "TP. Thanh Hóa", "Thanh Hóa", 19.8067, 105.7852),
            new GeoLocationDto("Biên Hòa, Đồng Nai", "Biên Hòa", "TP. Biên Hòa", "Đồng Nai", 10.9574, 106.8427),
            new GeoLocationDto("Thủ Dầu Một, Bình Dương", "Bình Dương", "Thủ Dầu Một", "Bình Dương", 10.9804, 106.6519),
            new GeoLocationDto("Sa Pa, Lào Cai", "Sa Pa", "TX. Sa Pa", "Lào Cai", 22.3364, 103.8438),
            new GeoLocationDto("Phan Thiết, Bình Thuận", "Phan Thiết", "TP. Phan Thiết", "Bình Thuận", 10.9289, 108.1021)
    );

    private final RestClient restClient;
    private final ConcurrentHashMap<String, CacheEntry<GeoLocationDto>> reverseCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CacheEntry<List<GeoLocationDto>>> searchCache = new ConcurrentHashMap<>();

    public GeoService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2500);
        factory.setReadTimeout(3000);
        this.restClient = RestClient.builder()
                .baseUrl(NOMINATIM_BASE_URL)
                .requestFactory(factory)
                .defaultHeader("User-Agent", USER_AGENT)
                .defaultHeader("Accept", "application/json")
                .build();
    }

    public GeoLocationDto reverseGeocode(double lat, double lng) {
        String gridKey = String.format(Locale.US, "%.2f:%.2f", lat, lng);
        Instant now = Instant.now();
        CacheEntry<GeoLocationDto> cached = reverseCache.get(gridKey);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }

        try {
            JsonNode root = restClient.get()
                    .uri("/reverse?format=jsonv2&lat={lat}&lon={lng}&zoom=14&addressdetails=1&accept-language=vi", lat, lng)
                    .retrieve()
                    .body(JsonNode.class);

            if (root != null && root.has("address")) {
                GeoLocationDto parsed = parseNominatimNode(root, lat, lng);
                putCache(reverseCache, gridKey, parsed, now.plus(REVERSE_CACHE_TTL));
                return parsed;
            }
        } catch (Exception ex) {
            log.warn("Nominatim reverse geocode failed for {},{}: {}", lat, lng, ex.getMessage());
        }

        GeoLocationDto nearest = findNearestVietnamCity(lat, lng);
        putCache(reverseCache, gridKey, nearest, now.plus(Duration.ofMinutes(15)));
        return nearest;
    }

    public List<GeoLocationDto> searchVietnamLocations(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return VIETNAM_MAJOR_CITIES;
        }
        String trimmed = rawQuery.trim();
        if (trimmed.length() < 2) {
            return filterMajorCities(trimmed);
        }

        String cacheKey = normalizeSearchKey(trimmed);
        Instant now = Instant.now();
        CacheEntry<List<GeoLocationDto>> cached = searchCache.get(cacheKey);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }

        Map<String, GeoLocationDto> merged = new LinkedHashMap<>();
        for (GeoLocationDto city : filterMajorCities(trimmed)) {
            merged.put(city.shortLabel().toLowerCase(Locale.ROOT), city);
        }

        try {
            String encoded = URLEncoder.encode(trimmed, StandardCharsets.UTF_8);
            JsonNode results = restClient.get()
                    .uri("/search?format=jsonv2&countrycodes=vn&addressdetails=1&limit=6&accept-language=vi&q=" + encoded)
                    .retrieve()
                    .body(JsonNode.class);

            if (results != null && results.isArray()) {
                for (JsonNode item : results) {
                    double itemLat = item.path("lat").asDouble(Double.NaN);
                    double itemLng = item.path("lon").asDouble(Double.NaN);
                    if (Double.isNaN(itemLat) || Double.isNaN(itemLng)) {
                        continue;
                    }
                    GeoLocationDto dto = parseNominatimNode(item, itemLat, itemLng);
                    merged.putIfAbsent(dto.shortLabel().toLowerCase(Locale.ROOT), dto);
                }
            }
        } catch (Exception ex) {
            log.warn("Nominatim search failed for query '{}': {}", trimmed, ex.getMessage());
        }

        List<GeoLocationDto> list = new ArrayList<>(merged.values()).stream().limit(8).toList();
        putCache(searchCache, cacheKey, list, now.plus(SEARCH_CACHE_TTL));
        return list;
    }

    private GeoLocationDto parseNominatimNode(JsonNode node, double lat, double lng) {
        JsonNode addr = node.path("address");
        String district = firstNonBlank(
                addr.path("city_district").asText(""),
                addr.path("suburb").asText(""),
                addr.path("county").asText(""),
                addr.path("town").asText(""),
                addr.path("village").asText("")
        );
        String province = firstNonBlank(
                addr.path("city").asText(""),
                addr.path("state").asText(""),
                addr.path("province").asText(""),
                addr.path("municipality").asText("")
        );
        String displayName = firstNonBlank(node.path("display_name").asText(""), province, "Việt Nam");

        String shortLabel;
        if (!district.isEmpty() && !province.isEmpty() && !district.equalsIgnoreCase(province)) {
            shortLabel = district + ", " + province;
        } else if (!province.isEmpty()) {
            shortLabel = province;
        } else if (!district.isEmpty()) {
            shortLabel = district;
        } else {
            shortLabel = "Việt Nam";
        }

        return new GeoLocationDto(
                displayName,
                shortLabel,
                district.isEmpty() ? null : district,
                province.isEmpty() ? null : province,
                lat,
                lng
        );
    }

    private List<GeoLocationDto> filterMajorCities(String query) {
        String normalizedQuery = normalizeSearchKey(query);
        return VIETNAM_MAJOR_CITIES.stream()
                .filter(c -> normalizeSearchKey(c.shortLabel() + " " + c.displayName()).contains(normalizedQuery))
                .toList();
    }

    private GeoLocationDto findNearestVietnamCity(double lat, double lng) {
        GeoLocationDto best = VIETNAM_MAJOR_CITIES.get(0);
        double bestDist = Double.MAX_VALUE;
        for (GeoLocationDto city : VIETNAM_MAJOR_CITIES) {
            double dLat = city.latitude() - lat;
            double dLng = city.longitude() - lng;
            double distSq = dLat * dLat + dLng * dLng;
            if (distSq < bestDist) {
                bestDist = distSq;
                best = city;
            }
        }
        return new GeoLocationDto(
                best.displayName(),
                best.shortLabel(),
                best.district(),
                best.province(),
                lat,
                lng
        );
    }

    private String normalizeSearchKey(String input) {
        String decomposed = Normalizer.normalize(input.toLowerCase(Locale.ROOT).trim(), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd');
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return "";
    }

    private <T> void putCache(ConcurrentHashMap<String, CacheEntry<T>> map, String key, T value, Instant expiresAt) {
        if (map.size() >= MAX_CACHE_SIZE) {
            map.clear();
        }
        map.put(key, new CacheEntry<>(value, expiresAt));
    }

    private record CacheEntry<T>(T value, Instant expiresAt) {
    }
}
