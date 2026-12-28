package com.moodgo.config;

import io.minio.MinioClient;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class MinioConfig {

    @Bean
    @ConditionalOnProperty(name = "app.storage.provider", havingValue = "minio", matchIfMissing = true)
    public MinioClient minioClient(MinioProperties properties) {
        if (properties.endpoint() == null || properties.endpoint().isBlank()) {
            throw new IllegalStateException("app.minio.endpoint is required when app.storage.provider=minio");
        }
        MinioClient.Builder builder = MinioClient.builder()
                .endpoint(properties.endpoint().trim())
                .credentials(properties.accessKey(), properties.secretKey());

        if (properties.region() != null && !properties.region().isBlank()) {
            builder.region(properties.region().trim());
        }

        return builder.build();
    }
}
