package com.moodgo.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.minio")
public record MinioProperties(
        String endpoint,
        String accessKey,
        String secretKey,
        String bucket,
        String region,
        Boolean autoCreateBucket
) {
    public MinioProperties(String endpoint, String accessKey, String secretKey, String bucket) {
        this(endpoint, accessKey, secretKey, bucket, null, Boolean.TRUE);
    }

    public boolean isAutoCreateBucket() {
        return autoCreateBucket == null || autoCreateBucket;
    }
}
