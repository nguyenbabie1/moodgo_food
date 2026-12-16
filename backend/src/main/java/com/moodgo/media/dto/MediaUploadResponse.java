package com.moodgo.media.dto;

public record MediaUploadResponse(
        String objectKey,
        String url,
        String contentType,
        long sizeBytes
) {
}
