package com.moodgo.auth.dto;

public record AuthResponse(
        String accessToken,
        String tokenType,
        UserProfileResponse user
) {

    public static AuthResponse bearer(String accessToken, UserProfileResponse user) {
        return new AuthResponse(accessToken, "Bearer", user);
    }
}
