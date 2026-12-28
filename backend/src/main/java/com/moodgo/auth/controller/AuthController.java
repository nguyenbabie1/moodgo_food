package com.moodgo.auth.controller;

import com.moodgo.auth.dto.AccessLogItemResponse;
import com.moodgo.auth.dto.AuthResponse;
import com.moodgo.auth.dto.LoginRequest;
import com.moodgo.auth.dto.RegisterRequest;
import com.moodgo.auth.dto.UpdateProfileRequest;
import com.moodgo.auth.dto.UserProfileResponse;
import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.auth.service.AccessLogService;
import com.moodgo.auth.service.AuthService;
import com.moodgo.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "User registration, login, profile, and access history endpoints")
public class AuthController {

    private final AuthService authService;
    private final AccessLogService accessLogService;

    @PostMapping("/register")
    @Operation(summary = "Register a new USER account")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest
    ) {
        String ipAddress = accessLogService.extractClientIp(httpRequest);
        String userAgent = accessLogService.extractUserAgent(httpRequest);
        AuthResponse response = authService.register(request, ipAddress, userAgent);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đăng ký tài khoản thành công", response));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with email and password")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        String ipAddress = accessLogService.extractClientIp(httpRequest);
        String userAgent = accessLogService.extractUserAgent(httpRequest);
        AuthResponse response = authService.login(request, ipAddress, userAgent);
        return ResponseEntity.ok(ApiResponse.ok("Đăng nhập thành công", response));
    }

    @GetMapping("/me")
    @Operation(
            summary = "Get current authenticated user profile",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<UserProfileResponse>> me(@AuthenticationPrincipal UserPrincipal principal) {
        UserProfileResponse profile = authService.getCurrentUser(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Lấy thông tin tài khoản thành công", profile));
    }

    @PatchMapping("/me")
    @Operation(
            summary = "Update current authenticated user profile (fullName, bio, avatarUrl)",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateMe(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request,
            HttpServletRequest httpRequest
    ) {
        String ipAddress = accessLogService.extractClientIp(httpRequest);
        String userAgent = accessLogService.extractUserAgent(httpRequest);
        UserProfileResponse updated = authService.updateProfile(principal.getId(), request, ipAddress, userAgent);
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật hồ sơ cá nhân thành công", updated));
    }

    @GetMapping("/me/access-logs")
    @Operation(
            summary = "Get recent 10 access logs for current authenticated user",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<List<AccessLogItemResponse>>> myAccessLogs(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<AccessLogItemResponse> logs = accessLogService.getMyRecentLogs(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Lấy lịch sử truy cập cá nhân thành công", logs));
    }
}
