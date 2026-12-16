package com.moodgo.weather.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.moodgo.weather.client.OpenMeteoClient;
import com.moodgo.weather.dto.OpenMeteoApiResponse;
import com.moodgo.weather.dto.WeatherResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WeatherServiceTest {

    @Mock
    private OpenMeteoClient openMeteoClient;

    @Mock
    private StringRedisTemplate stringRedisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    private ObjectMapper objectMapper;
    private Clock fixedClock;
    private WeatherService weatherService;

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder()
                .findAndAddModules()
                .build();
        // 2026-10-15 15:30 Hanoi time (Autumn, AFTERNOON)
        Instant fixedInstant = ZonedDateTime.of(2026, 10, 15, 15, 30, 0, 0, WeatherService.HANOI_ZONE).toInstant();
        fixedClock = Clock.fixed(fixedInstant, WeatherService.HANOI_ZONE);
        weatherService = new WeatherService(openMeteoClient, stringRedisTemplate, objectMapper, fixedClock);
    }

    @Test
    void roundToGridAndFormatGridKeyShouldSnapCoordinatesTo002DegreeGrid() {
        double roundedLat = WeatherService.roundToGrid(21.0285);
        double roundedLng = WeatherService.roundToGrid(105.8542);

        assertThat(roundedLat).isCloseTo(21.02, within(1e-9));
        assertThat(roundedLng).isCloseTo(105.86, within(1e-9));
        assertThat(WeatherService.formatGridKey(roundedLat, roundedLng)).isEqualTo("21.02:105.86");
    }

    @Test
    void getCurrentWeatherShouldReturnCachedDataOnRedisHitWithoutCallingOpenMeteo() throws Exception {
        String expectedRedisKey = WeatherService.CACHE_KEY_PREFIX + "21.02:105.86";
        Instant fetchedEarlier = Instant.parse("2026-10-15T08:15:00Z");
        WeatherResponse cachedEntry = new WeatherResponse(
                21.0211,
                105.8599,
                "21.02:105.86",
                27.5,
                70,
                0,
                "CLEAR",
                "Trời quang đãng",
                "sunny",
                "cool",
                "LUNCH",
                "Buổi trưa",
                "Trời nắng đẹp, rất lý tưởng cho quán view hồ, ngoài trời hoặc đi dạo.",
                false,
                false,
                fetchedEarlier
        );

        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get(expectedRedisKey)).thenReturn(objectMapper.writeValueAsString(cachedEntry));

        WeatherResponse response = weatherService.getCurrentWeather(21.0285, 105.8542);

        assertThat(response.cacheHit()).isTrue();
        assertThat(response.fallback()).isFalse();
        assertThat(response.latitude()).isEqualTo(21.0285);
        assertThat(response.longitude()).isEqualTo(105.8542);
        assertThat(response.gridKey()).isEqualTo("21.02:105.86");
        assertThat(response.temperatureC()).isEqualTo(27.5);
        assertThat(response.condition()).isEqualTo("CLEAR");
        assertThat(response.timeSlot()).isEqualTo("AFTERNOON");
        assertThat(response.fetchedAt()).isEqualTo(fetchedEarlier);

        verify(openMeteoClient, never()).fetchCurrentWeather(any(Double.class), any(Double.class));
        verify(valueOperations, never()).set(anyString(), anyString(), any(Duration.class));
    }

    @Test
    void getCurrentWeatherShouldFetchFromOpenMeteoAndCacheWith30MinuteTtlOnMiss() {
        String expectedRedisKey = WeatherService.CACHE_KEY_PREFIX + "21.02:105.86";
        OpenMeteoApiResponse apiResponse = new OpenMeteoApiResponse(
                21.02,
                105.86,
                new OpenMeteoApiResponse.CurrentWeather(26.44, 88, 61)
        );

        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get(expectedRedisKey)).thenReturn(null);
        when(openMeteoClient.fetchCurrentWeather(21.02, 105.86)).thenReturn(apiResponse);

        WeatherResponse response = weatherService.getCurrentWeather(21.0285, 105.8542);

        assertThat(response.cacheHit()).isFalse();
        assertThat(response.fallback()).isFalse();
        assertThat(response.gridKey()).isEqualTo("21.02:105.86");
        assertThat(response.temperatureC()).isEqualTo(26.4);
        assertThat(response.humidityPercent()).isEqualTo(88);
        assertThat(response.weatherCode()).isEqualTo(61);
        assertThat(response.condition()).isEqualTo("RAIN");
        assertThat(response.weatherBucket()).isEqualTo("rainy");
        assertThat(response.theme()).isEqualTo("rainy");
        assertThat(response.timeSlot()).isEqualTo("AFTERNOON");

        verify(openMeteoClient).fetchCurrentWeather(21.02, 105.86);
        verify(valueOperations).set(eq(expectedRedisKey), anyString(), eq(Duration.ofMinutes(30)));
    }

    @Test
    void getCurrentWeatherShouldReturnSeasonalFallbackWhenOpenMeteoThrowsException() {
        String expectedRedisKey = WeatherService.CACHE_KEY_PREFIX + "21.02:105.86";

        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get(expectedRedisKey)).thenReturn(null);
        when(openMeteoClient.fetchCurrentWeather(21.02, 105.86))
                .thenThrow(new RuntimeException("Open-Meteo timeout"));

        WeatherResponse response = weatherService.getCurrentWeather(21.0285, 105.8542);

        assertThat(response.fallback()).isTrue();
        assertThat(response.cacheHit()).isFalse();
        assertThat(response.gridKey()).isEqualTo("21.02:105.86");
        assertThat(response.temperatureC()).isEqualTo(25.0);
        assertThat(response.humidityPercent()).isEqualTo(68);
        assertThat(response.condition()).isEqualTo("CLEAR");
        assertThat(response.weatherBucket()).isEqualTo("sunny");
        assertThat(response.timeSlot()).isEqualTo("AFTERNOON");

        verify(valueOperations, never()).set(anyString(), anyString(), any(Duration.class));
    }

    @Test
    void getCurrentWeatherShouldReturnSeasonalFallbackWhenOpenMeteoPayloadIsIncomplete() {
        String expectedRedisKey = WeatherService.CACHE_KEY_PREFIX + "21.02:105.86";

        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get(expectedRedisKey)).thenReturn(null);
        when(openMeteoClient.fetchCurrentWeather(21.02, 105.86))
                .thenReturn(new OpenMeteoApiResponse(21.02, 105.86, null));

        WeatherResponse response = weatherService.getCurrentWeather(21.0285, 105.8542);

        assertThat(response.fallback()).isTrue();
        assertThat(response.cacheHit()).isFalse();
        verify(valueOperations, never()).set(anyString(), anyString(), any(Duration.class));
    }
}
