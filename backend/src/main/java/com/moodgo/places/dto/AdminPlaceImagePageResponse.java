package com.moodgo.places.dto;

import java.util.List;

public record AdminPlaceImagePageResponse(
        List<AdminPlaceImageItem> items,
        int page,
        int size,
        long totalElements,
        int totalPages
) {
}
