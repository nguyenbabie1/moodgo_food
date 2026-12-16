package com.moodgo.weather.client;

import com.moodgo.weather.dto.OpenMeteoApiResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;

@Component
public class OpenMeteoClient {

    private static final int TIMEOUT_MS = (int) Duration.ofSeconds(2).toMillis();

    private final RestClient restClient;

    public OpenMeteoClient(
            @Value("${app.external.open-meteo-base-url:https://api.open-meteo.com/v1}") String baseUrl
    ) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(TIMEOUT_MS);
        requestFactory.setReadTimeout(TIMEOUT_MS);

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    public OpenMeteoApiResponse fetchCurrentWeather(double latitude, double longitude) {
        return restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/forecast")
                        .queryParam("latitude", latitude)
                        .queryParam("longitude", longitude)
                        .queryParam("current", "temperature_2m,relative_humidity_2m,weather_code")
                        .queryParam("timezone", "Asia/Ho_Chi_Minh")
                        .build())
                .retrieve()
                .body(OpenMeteoApiResponse.class);
    }
}
