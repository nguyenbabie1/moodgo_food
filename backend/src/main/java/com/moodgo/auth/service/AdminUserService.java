package com.moodgo.auth.service;

import com.moodgo.auth.dto.AdminUserListResponse;
import com.moodgo.auth.dto.AdminUserResponse;
import com.moodgo.auth.entity.Role;
import com.moodgo.auth.entity.User;
import com.moodgo.auth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AdminUserService {

    private static final int MIN_PAGE_SIZE = 1;
    private static final int MAX_PAGE_SIZE = 100;
    private static final int MAX_SEARCH_LENGTH = 100;

    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public AdminUserListResponse listUsers(String rawSearch, String rawRole, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, size));

        Role roleFilter = parseRole(rawRole);
        String searchPattern = buildSearchPattern(rawSearch);

        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<User> userPage = queryUsers(roleFilter, searchPattern, pageable);

        List<AdminUserResponse> items = userPage.getContent().stream()
                .map(AdminUserResponse::from)
                .toList();

        long totalAdmins = userRepository.countByRole(Role.ADMIN);
        long totalUsers = userRepository.countByRole(Role.USER);
        long newLast7Days = userRepository.countByCreatedAtAfter(Instant.now().minus(7, ChronoUnit.DAYS));

        return new AdminUserListResponse(
                items,
                userPage.getNumber(),
                userPage.getSize(),
                userPage.getTotalElements(),
                userPage.getTotalPages(),
                totalAdmins,
                totalUsers,
                newLast7Days
        );
    }

    private Page<User> queryUsers(Role roleFilter, String searchPattern, Pageable pageable) {
        if (roleFilter != null && searchPattern != null) {
            return userRepository.searchByRoleAndKeyword(roleFilter, searchPattern, pageable);
        }
        if (roleFilter != null) {
            return userRepository.findByRole(roleFilter, pageable);
        }
        if (searchPattern != null) {
            return userRepository.searchByKeyword(searchPattern, pageable);
        }
        return userRepository.findAll(pageable);
    }

    private Role parseRole(String rawRole) {
        if (rawRole == null || rawRole.isBlank()) {
            return null;
        }
        String normalized = rawRole.trim().toUpperCase(Locale.ROOT);
        try {
            return Role.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Vai trò không hợp lệ. Chỉ chấp nhận USER hoặc ADMIN");
        }
    }

    private String buildSearchPattern(String rawSearch) {
        if (rawSearch == null) {
            return null;
        }
        String trimmed = rawSearch.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.length() > MAX_SEARCH_LENGTH) {
            trimmed = trimmed.substring(0, MAX_SEARCH_LENGTH);
        }
        String escaped = trimmed.toLowerCase(Locale.ROOT)
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
        return "%" + escaped + "%";
    }
}
