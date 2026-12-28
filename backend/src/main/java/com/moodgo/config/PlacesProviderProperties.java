package com.moodgo.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.places.provider")
public record PlacesProviderProperties(
        String googleApiKey,
        Integer googleDailyLimit,
        Boolean osmEnabled,
        Integer syncThreshold,
        Integer syncTtlHours
) {
    public boolean hasGoogleApiKey() {
        return googleApiKey != null && !googleApiKey.isBlank();
    }

    public int resolvedGoogleDailyLimit() {
        return googleDailyLimit != null && googleDailyLimit > 0 ? googleDailyLimit : 100;
    }

    public boolean isOsmEnabled() {
        return osmEnabled == null || osmEnabled;
    }

    public int resolvedSyncThreshold() {
        return syncThreshold != null && syncThreshold > 0 ? syncThreshold : 10;
    }

    public int resolvedSyncTtlHours() {
        return syncTtlHours != null && syncTtlHours > 0 ? syncTtlHours : 168;
    }
}
