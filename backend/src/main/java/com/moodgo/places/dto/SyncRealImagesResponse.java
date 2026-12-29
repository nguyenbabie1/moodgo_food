package com.moodgo.places.dto;

public record SyncRealImagesResponse(
        int processed,
        int updated,
        int skipped,
        int remainingStockImages,
        String providerUsed
) {
}
