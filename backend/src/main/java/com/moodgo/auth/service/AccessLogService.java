package com.moodgo.auth.service;

import com.moodgo.auth.dto.AccessLogItemResponse;
import com.moodgo.auth.dto.AdminAccessLogListResponse;
import com.moodgo.auth.entity.UserAccessLog;
import com.moodgo.auth.repository.UserAccessLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
public class AccessLogService {

    public static final String ACTION_REGISTER = "REGISTER";
    public static final String ACTION_LOGIN_SUCCESS = "LOGIN_SUCCESS";
    public static final String ACTION_LOGIN_FAILED = "LOGIN_FAILED";
    public static final String ACTION_PROFILE_UPDATE = "PROFILE_UPDATE";

    private static final ZoneId HANOI_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 100;
    private static final Set<String> KNOWN_ACTIONS = Set.of(
            ACTION_REGISTER,
            ACTION_LOGIN_SUCCESS,
            ACTION_LOGIN_FAILED,
            ACTION_PROFILE_UPDATE
    );

    private final UserAccessLogRepository accessLogRepository;
    private final TransactionTemplate requiresNewTx;

    @Autowired
    public AccessLogService(
            UserAccessLogRepository accessLogRepository,
            @Autowired(required = false) PlatformTransactionManager transactionManager
    ) {
        this.accessLogRepository = accessLogRepository;
        if (transactionManager != null) {
            TransactionTemplate template = new TransactionTemplate(transactionManager);
            template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            this.requiresNewTx = template;
        } else {
            this.requiresNewTx = null;
        }
    }

    public AccessLogService(UserAccessLogRepository accessLogRepository) {
        this(accessLogRepository, null);
    }

    /**
     * Records an authentication/profile access event within the caller's transaction
     * so newly inserted users (e.g., during registration) satisfy the FK constraint.
     */
    public void record(
            UUID userId,
            String email,
            String action,
            String ipAddress,
            String userAgent,
            String path,
            int statusCode
    ) {
        try {
            persistEntry(userId, email, action, ipAddress, userAgent, path, statusCode);
        } catch (Exception ex) {
            log.warn("Could not persist access log [action={}, email={}]: {}", action, email, ex.getMessage());
        }
    }

    /**
     * Records an event (such as LOGIN_FAILED) in an independent REQUIRES_NEW transaction
     * fully wrapped inside try/catch so even commit-time errors can never fail the HTTP request.
     */
    public void recordInNewTransaction(
            UUID userId,
            String email,
            String action,
            String ipAddress,
            String userAgent,
            String path,
            int statusCode
    ) {
        try {
            if (requiresNewTx != null) {
                requiresNewTx.executeWithoutResult(status ->
                        persistEntry(userId, email, action, ipAddress, userAgent, path, statusCode)
                );
            } else {
                persistEntry(userId, email, action, ipAddress, userAgent, path, statusCode);
            }
        } catch (Exception ex) {
            log.warn("Could not persist independent access log [action={}, email={}]: {}", action, email, ex.getMessage());
        }
    }

    private void persistEntry(
            UUID userId,
            String email,
            String action,
            String ipAddress,
            String userAgent,
            String path,
            int statusCode
    ) {
        UserAccessLog entry = UserAccessLog.builder()
                .userId(userId)
                .email(truncate(email, 255))
                .action(truncate(action != null ? action.trim().toUpperCase(Locale.ROOT) : "UNKNOWN", 40))
                .ipAddress(truncate(ipAddress, 64))
                .userAgent(truncate(userAgent, 300))
                .path(truncate(path, 200))
                .statusCode((short) statusCode)
                .build();
        accessLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public List<AccessLogItemResponse> getMyRecentLogs(UUID userId) {
        if (userId == null) {
            return List.of();
        }
        return accessLogRepository.findTop10ByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toItemResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminAccessLogListResponse listAdminAccessLogs(String search, String action, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = size <= 0 ? DEFAULT_PAGE_SIZE : Math.min(size, MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        String normalizedAction = normalizeActionFilter(action);
        String trimmedSearch = search != null ? search.trim() : "";

        Page<UserAccessLog> resultPage;
        if (!trimmedSearch.isEmpty() && normalizedAction != null) {
            String pattern = "%" + escapeLike(trimmedSearch.toLowerCase(Locale.ROOT)) + "%";
            resultPage = accessLogRepository.searchByActionAndKeyword(normalizedAction, pattern, pageable);
        } else if (!trimmedSearch.isEmpty()) {
            String pattern = "%" + escapeLike(trimmedSearch.toLowerCase(Locale.ROOT)) + "%";
            resultPage = accessLogRepository.searchByKeyword(pattern, pageable);
        } else if (normalizedAction != null) {
            resultPage = accessLogRepository.findByAction(normalizedAction, pageable);
        } else {
            resultPage = accessLogRepository.findAll(pageable);
        }

        Instant startOfToday = LocalDate.now(HANOI_ZONE).atStartOfDay(HANOI_ZONE).toInstant();
        Instant last24h = Instant.now().minus(24, ChronoUnit.HOURS);

        long totalToday = accessLogRepository.countByCreatedAtAfter(startOfToday);
        long failedLogins24h = accessLogRepository.countByActionAndCreatedAtAfter(ACTION_LOGIN_FAILED, last24h);
        long activeUsers24h = accessLogRepository.countDistinctActiveUsersSince(last24h);

        List<AccessLogItemResponse> items = resultPage.getContent().stream()
                .map(this::toItemResponse)
                .toList();

        return new AdminAccessLogListResponse(
                items,
                resultPage.getNumber(),
                resultPage.getSize(),
                resultPage.getTotalElements(),
                resultPage.getTotalPages(),
                totalToday,
                failedLogins24h,
                activeUsers24h
        );
    }

    public String extractClientIp(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty()) {
                return truncate(first, 64);
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return truncate(realIp.trim(), 64);
        }
        return truncate(request.getRemoteAddr(), 64);
    }

    public String extractUserAgent(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String ua = request.getHeader("User-Agent");
        return ua != null && !ua.isBlank() ? truncate(ua.trim(), 300) : null;
    }

    public String parseDeviceLabel(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "Không rõ thiết bị";
        }
        String lower = userAgent.toLowerCase(Locale.ROOT);

        String browser;
        if (lower.contains("edg/")) {
            browser = "Edge";
        } else if (lower.contains("opr/") || lower.contains("opera")) {
            browser = "Opera";
        } else if (lower.contains("chrome/") && !lower.contains("edg/")) {
            browser = "Chrome";
        } else if (lower.contains("firefox/")) {
            browser = "Firefox";
        } else if (lower.contains("safari/") && !lower.contains("chrome/")) {
            browser = "Safari";
        } else if (lower.contains("curl/")) {
            browser = "cURL";
        } else {
            browser = "Trình duyệt khác";
        }

        String os;
        if (lower.contains("iphone")) {
            os = "iPhone";
        } else if (lower.contains("ipad")) {
            os = "iPad";
        } else if (lower.contains("android")) {
            os = "Android";
        } else if (lower.contains("windows")) {
            os = "Windows";
        } else if (lower.contains("mac os x") || lower.contains("macintosh")) {
            os = "macOS";
        } else if (lower.contains("linux")) {
            os = "Linux";
        } else {
            os = "Thiết bị khác";
        }

        return browser + " · " + os;
    }

    private AccessLogItemResponse toItemResponse(UserAccessLog entry) {
        return new AccessLogItemResponse(
                entry.getId(),
                entry.getUserId(),
                entry.getEmail(),
                entry.getAction(),
                entry.getIpAddress(),
                entry.getUserAgent(),
                parseDeviceLabel(entry.getUserAgent()),
                entry.getPath(),
                entry.getStatusCode() != null ? entry.getStatusCode().intValue() : null,
                entry.getCreatedAt()
        );
    }

    private String normalizeActionFilter(String action) {
        if (action == null || action.isBlank()) {
            return null;
        }
        String upper = action.trim().toUpperCase(Locale.ROOT);
        if ("ALL".equals(upper)) {
            return null;
        }
        if (!KNOWN_ACTIONS.contains(upper)) {
            throw new IllegalArgumentException("Loại hành động không hợp lệ: " + action);
        }
        return upper;
    }

    private String escapeLike(String input) {
        return input
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }

    private String truncate(String value, int maxLen) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() <= maxLen ? trimmed : trimmed.substring(0, maxLen);
    }
}
