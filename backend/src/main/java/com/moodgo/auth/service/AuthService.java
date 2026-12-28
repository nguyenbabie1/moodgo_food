package com.moodgo.auth.service;

import com.moodgo.auth.dto.AuthResponse;
import com.moodgo.auth.dto.LoginRequest;
import com.moodgo.auth.dto.RegisterRequest;
import com.moodgo.auth.dto.UpdateProfileRequest;
import com.moodgo.auth.dto.UserProfileResponse;
import com.moodgo.auth.entity.Role;
import com.moodgo.auth.entity.User;
import com.moodgo.auth.repository.UserRepository;
import com.moodgo.auth.security.JwtService;
import com.moodgo.common.exception.DuplicateResourceException;
import com.moodgo.common.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URISyntaxException;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern SAFE_MEDIA_URL_PATTERN = Pattern.compile(
            "^/api/media/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\.(jpg|jpeg|png|webp)$"
    );

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AccessLogService accessLogService;

    @Autowired
    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AccessLogService accessLogService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.accessLogService = accessLogService;
    }

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this(userRepository, passwordEncoder, jwtService, null);
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        return register(request, null, null);
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String ipAddress, String userAgent) {
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateResourceException("Email đã được sử dụng");
        }

        Instant now = Instant.now();
        User user = User.builder()
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(request.password()))
                .fullName(request.fullName().trim())
                .role(Role.USER)
                .reputationScore(0)
                .lastLoginAt(now)
                .build();

        User savedUser = userRepository.save(user);
        recordAccess(
                savedUser.getId(),
                savedUser.getEmail(),
                AccessLogService.ACTION_REGISTER,
                ipAddress,
                userAgent,
                "/api/auth/register",
                201
        );

        String accessToken = jwtService.generateToken(savedUser.getId(), savedUser.getEmail(), savedUser.getRole());
        return AuthResponse.bearer(accessToken, UserProfileResponse.from(savedUser));
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        return login(request, null, null);
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String ipAddress, String userAgent) {
        String normalizedEmail = normalizeEmail(request.email());
        User user = userRepository.findByEmail(normalizedEmail).orElse(null);

        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            if (accessLogService != null) {
                accessLogService.recordInNewTransaction(
                        user != null ? user.getId() : null,
                        normalizedEmail,
                        AccessLogService.ACTION_LOGIN_FAILED,
                        ipAddress,
                        userAgent,
                        "/api/auth/login",
                        401
                );
            }
            throw new BadCredentialsException("Email hoặc mật khẩu không chính xác");
        }

        user.setLastLoginAt(Instant.now());
        User savedUser = userRepository.save(user);

        recordAccess(
                savedUser.getId(),
                savedUser.getEmail(),
                AccessLogService.ACTION_LOGIN_SUCCESS,
                ipAddress,
                userAgent,
                "/api/auth/login",
                200
        );

        String accessToken = jwtService.generateToken(savedUser.getId(), savedUser.getEmail(), savedUser.getRole());
        return AuthResponse.bearer(accessToken, UserProfileResponse.from(savedUser));
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getCurrentUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin người dùng"));
        return UserProfileResponse.from(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        return updateProfile(userId, request, null, null);
    }

    @Transactional
    public UserProfileResponse updateProfile(
            UUID userId,
            UpdateProfileRequest request,
            String ipAddress,
            String userAgent
    ) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin người dùng"));

        String trimmedName = request.fullName() != null ? request.fullName().trim() : "";
        if (trimmedName.length() < 2 || trimmedName.length() > 120) {
            throw new IllegalArgumentException("Họ tên phải từ 2 đến 120 ký tự");
        }

        String normalizedBio = normalizeOptionalText(request.bio(), 240);
        String validatedAvatarUrl = validateAndNormalizeAvatarUrl(request.avatarUrl());

        user.setFullName(trimmedName);
        user.setBio(normalizedBio);
        user.setAvatarUrl(validatedAvatarUrl);

        User saved = userRepository.save(user);

        recordAccess(
                saved.getId(),
                saved.getEmail(),
                AccessLogService.ACTION_PROFILE_UPDATE,
                ipAddress,
                userAgent,
                "/api/auth/me",
                200
        );

        return UserProfileResponse.from(saved);
    }

    private void recordAccess(
            UUID userId,
            String email,
            String action,
            String ipAddress,
            String userAgent,
            String path,
            int statusCode
    ) {
        if (accessLogService != null) {
            accessLogService.record(userId, email, action, ipAddress, userAgent, path, statusCode);
        }
    }

    private String validateAndNormalizeAvatarUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.length() > 500 || trimmed.contains("..") || containsWhitespace(trimmed)) {
            throw new IllegalArgumentException("Đường dẫn ảnh đại diện không hợp lệ");
        }
        if (SAFE_MEDIA_URL_PATTERN.matcher(trimmed).matches()) {
            return trimmed;
        }
        try {
            URI uri = new URI(trimmed);
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && !uri.getHost().isBlank()) {
                return trimmed;
            }
        } catch (URISyntaxException ignored) {
            // Fall through to error
        }
        throw new IllegalArgumentException(
                "Đường dẫn ảnh đại diện chỉ chấp nhận ảnh đã tải lên (/api/media/...) hoặc URL https://"
        );
    }

    private String normalizeOptionalText(String raw, int maxLen) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.length() > maxLen) {
            throw new IllegalArgumentException("Nội dung vượt quá độ dài tối đa " + maxLen + " ký tự");
        }
        return trimmed;
    }

    private boolean containsWhitespace(String value) {
        for (int i = 0; i < value.length(); i++) {
            if (Character.isWhitespace(value.charAt(i))) {
                return true;
            }
        }
        return false;
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
