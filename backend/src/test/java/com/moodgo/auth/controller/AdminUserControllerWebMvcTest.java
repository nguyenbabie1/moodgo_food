package com.moodgo.auth.controller;

import com.moodgo.auth.dto.AdminUserListResponse;
import com.moodgo.auth.dto.AdminUserResponse;
import com.moodgo.auth.entity.Role;
import com.moodgo.auth.security.JwtAuthenticationFilter;
import com.moodgo.auth.security.JwtService;
import com.moodgo.auth.security.UserPrincipal;
import com.moodgo.auth.service.AdminUserService;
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
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AdminUserController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, JwtAuthenticationFilter.class})
@EnableConfigurationProperties(CorsProperties.class)
class AdminUserControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AdminUserService adminUserService;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private UserDetailsService userDetailsService;

    @Test
    void listUsersShouldReturn200ForAdminWithoutPasswordHash() throws Exception {
        UUID adminId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Instant createdAt = Instant.parse("2026-04-01T10:00:00Z");

        UserPrincipal adminPrincipal = new UserPrincipal(
                adminId, "admin@moodgo.vn", "hashed-admin", "MoodGo Admin", Role.ADMIN, 100
        );
        AdminUserResponse item = new AdminUserResponse(
                userId,
                "alice@moodgo.vn",
                "Nguyen Alice",
                Role.USER,
                25,
                "/api/media/11111111-2222-3333-4444-555555555555.jpg",
                "Yêu ẩm thực Hà Nội",
                createdAt,
                createdAt
        );
        AdminUserListResponse listResponse = new AdminUserListResponse(
                List.of(item), 0, 20, 1L, 1, 1L, 10L, 3L
        );

        when(adminUserService.listUsers("alice", "USER", 0, 20)).thenReturn(listResponse);

        MvcResult result = mockMvc.perform(get("/api/admin/users")
                        .param("search", "alice")
                        .param("role", "USER")
                        .param("page", "0")
                        .param("size", "20")
                        .with(user(adminPrincipal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.items[0].id").value(userId.toString()))
                .andExpect(jsonPath("$.data.items[0].email").value("alice@moodgo.vn"))
                .andExpect(jsonPath("$.data.items[0].fullName").value("Nguyen Alice"))
                .andExpect(jsonPath("$.data.items[0].role").value("USER"))
                .andExpect(jsonPath("$.data.items[0].reputationScore").value(25))
                .andExpect(jsonPath("$.data.items[0].createdAt").value("2026-04-01T10:00:00Z"))
                .andExpect(jsonPath("$.data.page").value(0))
                .andExpect(jsonPath("$.data.size").value(20))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.totalPages").value(1))
                .andExpect(jsonPath("$.data.totalAdmins").value(1))
                .andExpect(jsonPath("$.data.totalUsers").value(10))
                .andExpect(jsonPath("$.data.newLast7Days").value(3))
                .andReturn();

        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain("passwordHash");
        assertThat(body).doesNotContain("preferencesJson");
        verify(adminUserService).listUsers("alice", "USER", 0, 20);
    }

    @Test
    void listUsersShouldReturn400ForAdminWhenRoleIsInvalid() throws Exception {
        UserPrincipal adminPrincipal = new UserPrincipal(
                UUID.randomUUID(), "admin@moodgo.vn", "hashed-admin", "MoodGo Admin", Role.ADMIN, 100
        );
        when(adminUserService.listUsers(null, "INVALID", 0, 20))
                .thenThrow(new IllegalArgumentException("Vai trò không hợp lệ. Chỉ chấp nhận USER hoặc ADMIN"));

        mockMvc.perform(get("/api/admin/users")
                        .param("role", "INVALID")
                        .with(user(adminPrincipal)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void listUsersShouldReturn403ForRegularUser() throws Exception {
        UserPrincipal userPrincipal = new UserPrincipal(
                UUID.randomUUID(), "alice@moodgo.vn", "hashed-user", "Nguyen Alice", Role.USER, 10
        );

        mockMvc.perform(get("/api/admin/users").with(user(userPrincipal)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void listUsersShouldReturn401WhenUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
    }
}
