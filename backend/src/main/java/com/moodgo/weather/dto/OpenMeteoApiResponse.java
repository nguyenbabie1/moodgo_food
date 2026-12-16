package com.moodgo.weather.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public record OpenMeteoApiResponse(
        Double latitude,
        Double longitude,
        CurrentWeather current
) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CurrentWeather(
            @JsonProperty("temperature_2m") Double temperature2m,
            @JsonProperty("relative_humidity_2m") Integer relativeHumidity2m,
            @JsonProperty("weather_code") Integer weatherCode
    ) {
    }
}
