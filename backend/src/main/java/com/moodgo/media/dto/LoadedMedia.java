package com.moodgo.media.dto;

public record LoadedMedia(
        byte[] bytes,
        String contentType
) {
}
