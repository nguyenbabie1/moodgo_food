package com.moodgo.geo.dto;

public record GeoLocationDto(
        String displayName,
        String shortLabel,
        String district,
        String province,
        double latitude,
        double longitude
) {
}
