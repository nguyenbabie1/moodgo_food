package com.moodgo.auth.dto;

import java.time.Instant;
import java.util.UUID;

public record AccessLogItemResponse(
        Long id,
        UUID userId,
        String email,
        String action,
        String ipAddress,
        String userAgent,
        String deviceLabel,
        String path,
        Integer statusCode,
        Instant createdAt
) {
}
