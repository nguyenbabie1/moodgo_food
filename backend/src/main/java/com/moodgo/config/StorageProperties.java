package com.moodgo.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.storage")
public record StorageProperties(
        String provider,
        String supabaseUrl,
        String supabaseServiceRoleKey,
        String supabaseBucket
) {
    public boolean isSupabaseProvider() {
        return provider != null && "supabase".equalsIgnoreCase(provider.trim());
    }
}
