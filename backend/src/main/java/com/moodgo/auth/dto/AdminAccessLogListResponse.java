package com.moodgo.auth.dto;

import java.util.List;

public record AdminAccessLogListResponse(
        List<AccessLogItemResponse> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        long totalToday,
        long failedLogins24h,
        long activeUsers24h
) {
}
