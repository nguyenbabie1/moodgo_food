package com.moodgo.places.provider;

import com.moodgo.places.entity.PlaceCategory;

import java.util.List;
import java.util.Locale;

public final class LivePlaceImageResolver {

    private static final List<String> FOOD_IMAGES = List.of(
            "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=75"
    );

    private static final List<String> DRINK_IMAGES = List.of(
            "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=800&q=75"
    );

    private static final List<String> SCENIC_IMAGES = List.of(
            "https://images.unsplash.com/photo-1555921015-5532091f6026?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1499678329028-101435549a4e?auto=format&fit=crop&w=800&q=75"
    );

    private LivePlaceImageResolver() {
    }

    public static String resolveFallbackImage(String name, PlaceCategory category) {
        String lower = name != null ? name.toLowerCase(Locale.ROOT) : "";
        int hash = Math.abs(lower.hashCode());

        if (lower.contains("phở") || lower.contains("bún")) {
            return "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("lẩu") || lower.contains("nướng")) {
            return "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("trà sữa") || lower.contains("matcha")) {
            return "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=75";
        }

        List<String> pool = switch (category) {
            case DRINK -> DRINK_IMAGES;
            case SCENIC -> SCENIC_IMAGES;
            case FOOD -> FOOD_IMAGES;
        };
        return pool.get(hash % pool.size());
    }
}
