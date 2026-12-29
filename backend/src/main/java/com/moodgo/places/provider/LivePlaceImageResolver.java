package com.moodgo.places.provider;

import com.moodgo.places.entity.PlaceCategory;

import java.util.List;
import java.util.Locale;

public final class LivePlaceImageResolver {

    private static final List<String> FOOD_IMAGES = List.of(
            "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=75"
    );

    private static final List<String> DRINK_IMAGES = List.of(
            "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1453614512568-c4024d13c247?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=800&q=75"
    );

    private static final List<String> SCENIC_IMAGES = List.of(
            "https://images.unsplash.com/photo-1555921015-5532091f6026?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1499678329028-101435549a4e?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1509030450996-dd1a26dda07a?auto=format&fit=crop&w=800&q=75",
            "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=75"
    );

    private LivePlaceImageResolver() {
    }

    public static String resolveFallbackImage(String name, PlaceCategory category) {
        String lower = name != null ? name.toLowerCase(Locale.ROOT) : "";
        int hash = Math.abs(lower.hashCode());

        if (lower.contains("phở") || lower.contains("bún")) {
            return (hash % 2 == 0)
                    ? "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=75"
                    : "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("lẩu")) {
            return "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("nướng") || lower.contains("bbq") || lower.contains("bún chả")) {
            return "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("cơm") || lower.contains("xôi")) {
            return "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("bánh mì")) {
            return "https://images.unsplash.com/photo-1600454309261-3dc9b7597637?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("hải sản") || lower.contains("ốc") || lower.contains("seafood")) {
            return "https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("pizza") || lower.contains("pasta")) {
            return "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("sushi") || lower.contains("ramen") || lower.contains("nhật") || lower.contains("izakaya")) {
            return "https://images.unsplash.com/photo-1553621042-f6e147245754?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("gà rán") || lower.contains("chicken")) {
            return "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("trà sữa") || lower.contains("matcha") || lower.contains("trà ")) {
            return "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("bar") || lower.contains("pub") || lower.contains("rooftop") || lower.contains("lounge")) {
            return "https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=800&q=75";
        }
        if (lower.contains("chùa") || lower.contains("đền") || lower.contains("văn miếu")) {
            return "https://images.unsplash.com/photo-1509030450996-dd1a26dda07a?auto=format&fit=crop&w=800&q=75";
        }

        List<String> pool = switch (category) {
            case DRINK -> DRINK_IMAGES;
            case SCENIC -> SCENIC_IMAGES;
            case FOOD -> FOOD_IMAGES;
        };
        return pool.get(hash % pool.size());
    }
}
