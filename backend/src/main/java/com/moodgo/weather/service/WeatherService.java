package com.moodgo.weather.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moodgo.weather.client.OpenMeteoClient;
import com.moodgo.weather.dto.OpenMeteoApiResponse;
import com.moodgo.weather.dto.WeatherResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.Month;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

@Slf4j
@Service
public class WeatherService {

    public static final ZoneId HANOI_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public static final String CACHE_KEY_PREFIX = "moodgo:weather:";
    public static final Duration CACHE_TTL = Duration.ofMinutes(30);
    private static final Duration REDIS_BACKOFF = Duration.ofMinutes(5);
    private static final int MAX_LOCAL_CACHE_ENTRIES = 500;
    private static final double GRID_STEP = 0.02;

    private final OpenMeteoClient openMeteoClient;
    private final StringRedisTemplate stringRedisTemplate;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final ConcurrentHashMap<String, LocalCacheEntry> localCache = new ConcurrentHashMap<>();
    private final AtomicReference<Instant> redisUnavailableUntil = new AtomicReference<>(Instant.EPOCH);

    @Autowired
    public WeatherService(
            OpenMeteoClient openMeteoClient,
            StringRedisTemplate stringRedisTemplate,
            ObjectMapper objectMapper
    ) {
        this(openMeteoClient, stringRedisTemplate, objectMapper, Clock.system(HANOI_ZONE));
    }

    public WeatherService(
            OpenMeteoClient openMeteoClient,
            StringRedisTemplate stringRedisTemplate,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.openMeteoClient = openMeteoClient;
        this.stringRedisTemplate = stringRedisTemplate;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public WeatherResponse getCurrentWeather(double latitude, double longitude) {
        double roundedLat = roundToGrid(latitude);
        double roundedLng = roundToGrid(longitude);
        String gridKey = formatGridKey(roundedLat, roundedLng);
        String redisKey = CACHE_KEY_PREFIX + gridKey;
        ZonedDateTime nowHanoi = ZonedDateTime.now(clock).withZoneSameInstant(HANOI_ZONE);
        TimeSlotInfo timeSlotInfo = resolveTimeSlot(nowHanoi.getHour());

        WeatherResponse cached = readFromCache(redisKey);
        if (cached != null) {
            return new WeatherResponse(
                    latitude,
                    longitude,
                    cached.gridKey(),
                    cached.temperatureC(),
                    cached.humidityPercent(),
                    cached.weatherCode(),
                    cached.condition(),
                    cached.conditionLabelVi(),
                    cached.weatherBucket(),
                    cached.theme(),
                    timeSlotInfo.code(),
                    timeSlotInfo.labelVi(),
                    cached.suggestionHint(),
                    true,
                    cached.fallback(),
                    cached.fetchedAt()
            );
        }

        try {
            OpenMeteoApiResponse apiResponse = openMeteoClient.fetchCurrentWeather(roundedLat, roundedLng);
            if (apiResponse == null || apiResponse.current() == null
                    || apiResponse.current().temperature2m() == null
                    || apiResponse.current().relativeHumidity2m() == null
                    || apiResponse.current().weatherCode() == null) {
                throw new IllegalStateException("Open-Meteo returned incomplete weather payload");
            }

            WeatherResponse fresh = buildWeatherResponse(
                    latitude,
                    longitude,
                    gridKey,
                    apiResponse.current().temperature2m(),
                    apiResponse.current().relativeHumidity2m(),
                    apiResponse.current().weatherCode(),
                    timeSlotInfo,
                    false,
                    false,
                    Instant.now(clock)
            );
            writeToCache(redisKey, fresh);
            return fresh;
        } catch (Exception ex) {
            log.warn("Failed to fetch weather from Open-Meteo for grid {}: {}", gridKey, ex.getMessage());
            return buildHanoiSeasonalFallback(latitude, longitude, gridKey, nowHanoi, timeSlotInfo);
        }
    }

    public static double roundToGrid(double value) {
        return Math.round(value / GRID_STEP) * GRID_STEP;
    }

    public static String formatGridKey(double roundedLat, double roundedLng) {
        return String.format(Locale.US, "%.2f:%.2f", roundedLat, roundedLng);
    }

    private WeatherResponse readFromCache(String redisKey) {
        Instant now = Instant.now(clock);
        LocalCacheEntry local = localCache.get(redisKey);
        if (local != null) {
            if (now.isBefore(local.expiresAt())) {
                return local.value();
            }
            localCache.remove(redisKey);
        }

        if (stringRedisTemplate == null || now.isBefore(redisUnavailableUntil.get())) {
            return null;
        }
        try {
            String json = stringRedisTemplate.opsForValue().get(redisKey);
            if (json == null || json.isBlank()) {
                return null;
            }
            WeatherResponse parsed = objectMapper.readValue(json, WeatherResponse.class);
            putLocalCache(redisKey, parsed, now);
            return parsed;
        } catch (Exception ex) {
            redisUnavailableUntil.set(now.plus(REDIS_BACKOFF));
            log.warn("Redis unavailable while reading weather cache for key {} (backing off 5m): {}", redisKey, ex.getMessage());
            return null;
        }
    }

    private void writeToCache(String redisKey, WeatherResponse response) {
        Instant now = Instant.now(clock);
        putLocalCache(redisKey, response, now);

        if (stringRedisTemplate == null || now.isBefore(redisUnavailableUntil.get())) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(response);
            stringRedisTemplate.opsForValue().set(redisKey, json, CACHE_TTL);
        } catch (Exception ex) {
            redisUnavailableUntil.set(now.plus(REDIS_BACKOFF));
            log.warn("Redis unavailable while writing weather cache for key {} (backing off 5m): {}", redisKey, ex.getMessage());
        }
    }

    private void putLocalCache(String key, WeatherResponse response, Instant now) {
        if (localCache.size() >= MAX_LOCAL_CACHE_ENTRIES) {
            localCache.clear();
        }
        localCache.put(key, new LocalCacheEntry(response, now.plus(CACHE_TTL)));
    }

    private WeatherResponse buildHanoiSeasonalFallback(
            double latitude,
            double longitude,
            String gridKey,
            ZonedDateTime nowHanoi,
            TimeSlotInfo timeSlotInfo
    ) {
        Month month = nowHanoi.getMonth();
        double tempC;
        int humidity;
        int weatherCode;

        if (latitude < 14.5) {
            // Southern Vietnam (TP.HCM, Mekong Delta, Phu Quoc): tropical warm year-round
            boolean rainySeason = month.getValue() >= 5 && month.getValue() <= 11;
            tempC = rainySeason ? 29.0 : 32.0;
            humidity = rainySeason ? 82 : 68;
            weatherCode = rainySeason ? 61 : 1;
        } else if (latitude < 18.0) {
            // Central Vietnam (Da Nang, Hue, Nha Trang)
            boolean rainySeason = month.getValue() >= 9 && month.getValue() <= 12;
            tempC = rainySeason ? 24.0 : 30.0;
            humidity = rainySeason ? 84 : 70;
            weatherCode = rainySeason ? 51 : 0;
        } else {
            switch (month) {
                case DECEMBER, JANUARY, FEBRUARY -> {
                    tempC = 17.0;
                    humidity = 75;
                    weatherCode = 3;
                }
                case MARCH, APRIL -> {
                    tempC = 23.0;
                    humidity = 85;
                    weatherCode = 51;
                }
                case MAY, JUNE, JULY, AUGUST -> {
                    tempC = 33.0;
                    humidity = 72;
                    weatherCode = 1;
                }
                default -> {
                    tempC = 25.0;
                    humidity = 68;
                    weatherCode = 0;
                }
            }
        }

        return buildWeatherResponse(
                latitude,
                longitude,
                gridKey,
                tempC,
                humidity,
                weatherCode,
                timeSlotInfo,
                false,
                true,
                Instant.now(clock)
        );
    }

    private WeatherResponse buildWeatherResponse(
            double latitude,
            double longitude,
            String gridKey,
            double temperatureC,
            int humidityPercent,
            int weatherCode,
            TimeSlotInfo timeSlotInfo,
            boolean cacheHit,
            boolean fallback,
            Instant fetchedAt
    ) {
        ConditionInfo conditionInfo = mapWmoCode(weatherCode);
        String weatherBucket = resolveWeatherBucket(conditionInfo.code(), temperatureC, humidityPercent);
        String theme = resolveTheme(weatherBucket, temperatureC);
        String hint = resolveSuggestionHint(weatherBucket);

        return new WeatherResponse(
                latitude,
                longitude,
                gridKey,
                Math.round(temperatureC * 10.0) / 10.0,
                humidityPercent,
                weatherCode,
                conditionInfo.code(),
                conditionInfo.labelVi(),
                weatherBucket,
                theme,
                timeSlotInfo.code(),
                timeSlotInfo.labelVi(),
                hint,
                cacheHit,
                fallback,
                fetchedAt
        );
    }

    private ConditionInfo mapWmoCode(int weatherCode) {
        return switch (weatherCode) {
            case 0 -> new ConditionInfo("CLEAR", "Trời quang đãng");
            case 1, 2, 3 -> new ConditionInfo("CLOUDY", "Nhiều mây");
            case 45, 48 -> new ConditionInfo("FOG", "Sương mù");
            case 51, 53, 55, 56, 57 -> new ConditionInfo("DRIZZLE", "Mưa phùn");
            case 61, 63, 65, 66, 67, 80, 81, 82 -> new ConditionInfo("RAIN", "Có mưa");
            case 95, 96, 99 -> new ConditionInfo("STORM", "Mưa dông");
            default -> new ConditionInfo("CLOUDY", "Nhiều mây");
        };
    }

    private String resolveWeatherBucket(String condition, double temperatureC, int humidityPercent) {
        if ("RAIN".equals(condition) || "DRIZZLE".equals(condition) || "STORM".equals(condition)) {
            return "rainy";
        }
        if (temperatureC <= 18.0) {
            return "cold";
        }
        if (temperatureC >= 32.0) {
            return "hot";
        }
        if (humidityPercent >= 82) {
            return "humid";
        }
        if ("CLEAR".equals(condition) && temperatureC >= 22.0) {
            return "sunny";
        }
        return "cool";
    }

    private String resolveTheme(String weatherBucket, double temperatureC) {
        return switch (weatherBucket) {
            case "rainy" -> "rainy";
            case "hot" -> "hot";
            case "sunny" -> temperatureC >= 29.0 ? "hot" : "cool";
            case "humid" -> temperatureC >= 30.0 ? "hot" : "cool";
            default -> "cool";
        };
    }

    private String resolveSuggestionHint(String weatherBucket) {
        return switch (weatherBucket) {
            case "rainy" -> "Trời đang mưa, ưu tiên quán trong nhà ấm cúng, dễ đỗ xe hoặc đồ nóng.";
            case "cold" -> "Trời se lạnh, rất hợp lẩu nướng, phở nóng hoặc cà phê trứng ấm áp.";
            case "hot" -> "Trời khá nóng, ưu tiên quán có điều hòa mát lạnh hoặc đồ uống giải nhiệt.";
            case "humid" -> "Trời nồm ẩm, chọn không gian trong nhà thoáng mát có điều hòa sẽ dễ chịu hơn.";
            case "sunny" -> "Trời nắng đẹp, rất lý tưởng cho quán view hồ, ngoài trời hoặc đi dạo.";
            default -> "Thời tiết mát mẻ dễ chịu, tha hồ chọn quán ngoài trời, rooftop hoặc dạo phố.";
        };
    }

    private TimeSlotInfo resolveTimeSlot(int hour) {
        if (hour >= 5 && hour < 11) {
            return new TimeSlotInfo("MORNING", "Buổi sáng");
        }
        if (hour >= 11 && hour < 14) {
            return new TimeSlotInfo("LUNCH", "Buổi trưa");
        }
        if (hour >= 14 && hour < 18) {
            return new TimeSlotInfo("AFTERNOON", "Buổi chiều");
        }
        if (hour >= 18 && hour < 22) {
            return new TimeSlotInfo("EVENING", "Buổi tối");
        }
        return new TimeSlotInfo("LATE_NIGHT", "Đêm muộn");
    }

    private record ConditionInfo(String code, String labelVi) {
    }

    private record TimeSlotInfo(String code, String labelVi) {
    }

    private record LocalCacheEntry(WeatherResponse value, Instant expiresAt) {
    }
}
