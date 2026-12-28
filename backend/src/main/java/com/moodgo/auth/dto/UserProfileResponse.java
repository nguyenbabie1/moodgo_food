package com.moodgo.auth.dto;

import com.moodgo.auth.entity.Role;
import com.moodgo.auth.entity.User;

import java.time.Instant;
import java.util.UUID;

public record UserProfileResponse(
        UUID id,
        String email,
        String fullName,
        Role role,
        Integer reputationScore,
        String avatarUrl,
        String bio,
        Instant lastLoginAt,
        Instant createdAt
) {

    public static UserProfileResponse from(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getRole(),
                user.getReputationScore(),
                user.getAvatarUrl(),
                user.getBio(),
                user.getLastLoginAt(),
                user.getCreatedAt()
        );
    }
}
