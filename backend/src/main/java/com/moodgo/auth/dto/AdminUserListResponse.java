package com.moodgo.auth.dto;

import java.util.List;

public record AdminUserListResponse(
        List<AdminUserResponse> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        long totalAdmins,
        long totalUsers,
        long newLast7Days
) {
}
