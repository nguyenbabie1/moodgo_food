package com.moodgo.auth.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moodgo.auth.dto.AccessLogItemResponse;
import com.moodgo.auth.dto.AuthResponse;
import com.moodgo.auth.dto.LoginRequest;
import com.moodgo.auth.dto.RegisterRequest;
import com.moodgo.auth.dto.UpdateProfileRequest;
import com.moodgo.auth.dto.UserProfileResponse;
import com.moodgo.auth.entity.Role;
import com.moodgo.auth.security.JwtAuthenticationFilter;
import com.moodgo.auth.security.JwtService;
import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.auth.service.AccessLogService;
import com.moodgo.auth.service.AuthService;
import com.moodgo.common.GlobalExceptionHandler;
import com.moodgo.common.exception.DuplicateResourceException;
import com.moodgo.config.CorsProperties;
import com.moodgo.config.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, JwtAuthenticationFilter.class})
@EnableConfigurationProperties(CorsProperties.class)
class AuthControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private AuthService authService;

    @MockBean
    private AccessLogService accessLogService;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private UserDetailsService userDetailsService;

    @Test
    void registerShouldReturn201WhenRequestIsValid() throws Exception {
        UUID userId = UUID.randomUUID();
        UserProfileResponse profile = new UserProfileResponse(
                userId, "alice@moodgo.vn", "Nguyen Alice", Role.USER, 0, null, null, null, Instant.now()
        );
        when(authService.register(any(RegisterRequest.class), any(), any()))
                .thenReturn(AuthResponse.bearer("jwt-token", profile));

        RegisterRequest request = new RegisterRequest("alice@moodgo.vn", "StrongPass123", "Nguyen Alice");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").value("jwt-token"))
                .andExpect(jsonPath("$.data.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.data.user.email").value("alice@moodgo.vn"))
                .andExpect(jsonPath("$.data.user.role").value("USER"));
    }

    @Test
    void registerShouldReturn400WhenValidationFails() throws Exception {
        RegisterRequest invalidRequest = new RegisterRequest("not-an-email", "short", "   ");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data.email").exists())
                .andExpect(jsonPath("$.data.password").exists())
                .andExpect(jsonPath("$.data.fullName").exists());
    }

    @Test
    void registerShouldReturn409WhenEmailAlreadyExists() throws Exception {
        when(authService.register(any(RegisterRequest.class), any(), any()))
                .thenThrow(new DuplicateResourceException("Email đã được sử dụng"));

        RegisterRequest request = new RegisterRequest("alice@moodgo.vn", "StrongPass123", "Nguyen Alice");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Email đã được sử dụng"));
    }

    @Test
    void loginShouldReturn400WhenRequestIsInvalid() throws Exception {
        LoginRequest invalidRequest = new LoginRequest("invalid-email", "");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data.email").exists())
                .andExpect(jsonPath("$.data.password").exists());
    }

    @Test
    void loginShouldReturn401WhenCredentialsAreInvalid() throws Exception {
        when(authService.login(any(LoginRequest.class), any(), any()))
                .thenThrow(new BadCredentialsException("Email hoặc mật khẩu không chính xác"));

        LoginRequest request = new LoginRequest("alice@moodgo.vn", "WrongPass123");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Email hoặc mật khẩu không chính xác"));
    }

    @Test
    void meShouldReturn401WhenUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void meShouldReturn200WhenAuthenticated() throws Exception {
        UUID userId = UUID.randomUUID();
        UserPrincipal principal = new UserPrincipal(userId, "alice@moodgo.vn", "hashed", "Nguyen Alice", Role.USER, 10);
        UserProfileResponse profile = new UserProfileResponse(
                userId, "alice@moodgo.vn", "Nguyen Alice", Role.USER, 10, null, "Bio", null, Instant.now()
        );

        when(authService.getCurrentUser(userId)).thenReturn(profile);

        mockMvc.perform(get("/api/auth/me").with(user(principal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.id").value(userId.toString()))
                .andExpect(jsonPath("$.data.email").value("alice@moodgo.vn"))
                .andExpect(jsonPath("$.data.reputationScore").value(10));
    }

    @Test
    void updateMeShouldReturn200WhenAuthenticated() throws Exception {
        UUID userId = UUID.randomUUID();
        UserPrincipal principal = new UserPrincipal(userId, "alice@moodgo.vn", "hashed", "Nguyen Alice", Role.USER, 10);
        String avatar = "/api/media/11111111-2222-3333-4444-555555555555.jpg";
        UserProfileResponse updated = new UserProfileResponse(
                userId, "alice@moodgo.vn", "Alice Updated", Role.USER, 10, avatar, "Thích cà phê", Instant.now(), Instant.now()
        );

        when(authService.updateProfile(eq(userId), any(UpdateProfileRequest.class), any(), any())).thenReturn(updated);

        UpdateProfileRequest req = new UpdateProfileRequest("Alice Updated", "Thích cà phê", avatar);

        mockMvc.perform(patch("/api/auth/me")
                        .with(user(principal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.fullName").value("Alice Updated"))
                .andExpect(jsonPath("$.data.avatarUrl").value(avatar));
    }

    @Test
    void myAccessLogsShouldReturn200WhenAuthenticated() throws Exception {
        UUID userId = UUID.randomUUID();
        UserPrincipal principal = new UserPrincipal(userId, "alice@moodgo.vn", "hashed", "Nguyen Alice", Role.USER, 10);
        AccessLogItemResponse logItem = new AccessLogItemResponse(
                1L, userId, "alice@moodgo.vn", "LOGIN_SUCCESS", "127.0.0.1", "Mozilla/5.0", "Chrome · Windows",
                "/api/auth/login", 200, Instant.parse("2026-04-01T10:00:00Z")
        );

        when(accessLogService.getMyRecentLogs(userId)).thenReturn(List.of(logItem));

        mockMvc.perform(get("/api/auth/me/access-logs").with(user(principal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data[0].action").value("LOGIN_SUCCESS"))
                .andExpect(jsonPath("$.data[0].deviceLabel").value("Chrome · Windows"));
    }
}
