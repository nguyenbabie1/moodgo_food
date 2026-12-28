package com.moodgo.auth.controller;

import com.moodgo.auth.dto.AccessLogItemResponse;
import com.moodgo.auth.dto.AdminAccessLogListResponse;
import com.moodgo.auth.entity.Role;
import com.moodgo.auth.security.JwtAuthenticationFilter;
import com.moodgo.auth.security.JwtService;
import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.auth.service.AccessLogService;
import com.moodgo.common.GlobalExceptionHandler;
import com.moodgo.config.CorsProperties;
import com.moodgo.config.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AdminAccessLogController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, JwtAuthenticationFilter.class})
@EnableConfigurationProperties(CorsProperties.class)
class AdminAccessLogControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AccessLogService accessLogService;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private UserDetailsService userDetailsService;

    @Test
    void listAccessLogsShouldReturn200ForAdmin() throws Exception {
        UserPrincipal admin = new UserPrincipal(
                UUID.randomUUID(), "admin@moodgo.vn", "hash", "Admin", Role.ADMIN, 100
        );
        AccessLogItemResponse item = new AccessLogItemResponse(
                1L, UUID.randomUUID(), "alice@moodgo.vn", "LOGIN_SUCCESS",
                "127.0.0.1", "Mozilla/5.0", "Chrome · Windows", "/api/auth/login", 200,
                Instant.parse("2026-04-01T10:00:00Z")
        );
        AdminAccessLogListResponse resp = new AdminAccessLogListResponse(
                List.of(item), 0, 20, 1L, 1, 5L, 1L, 3L
        );

        when(accessLogService.listAdminAccessLogs("alice", "LOGIN_SUCCESS", 0, 20)).thenReturn(resp);

        mockMvc.perform(get("/api/admin/access-logs")
                        .param("search", "alice")
                        .param("action", "LOGIN_SUCCESS")
                        .with(user(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.items[0].action").value("LOGIN_SUCCESS"))
                .andExpect(jsonPath("$.data.totalToday").value(5))
                .andExpect(jsonPath("$.data.failedLogins24h").value(1))
                .andExpect(jsonPath("$.data.activeUsers24h").value(3));
    }

    @Test
    void listAccessLogsShouldReturn403ForRegularUser() throws Exception {
        UserPrincipal regular = new UserPrincipal(
                UUID.randomUUID(), "alice@moodgo.vn", "hash", "Alice", Role.USER, 10
        );

        mockMvc.perform(get("/api/admin/access-logs").with(user(regular)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void listAccessLogsShouldReturn401WhenUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/admin/access-logs"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
    }
}
