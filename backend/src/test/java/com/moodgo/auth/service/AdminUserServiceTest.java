package com.moodgo.auth.service;

import com.moodgo.auth.dto.AdminUserListResponse;
import com.moodgo.auth.dto.AdminUserResponse;
import com.moodgo.auth.entity.Role;
import com.moodgo.auth.entity.User;
import com.moodgo.auth.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.lang.reflect.RecordComponent;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private AdminUserService adminUserService;

    @Test
    void listUsersShouldClampPaginationComputeStatsAndNeverExposeSensitiveFields() {
        UUID userId = UUID.randomUUID();
        Instant createdAt = Instant.now().minus(2, ChronoUnit.DAYS);
        User user = User.builder()
                .id(userId)
                .email("alice@moodgo.vn")
                .passwordHash("$2a$10$secretBcryptHashValue")
                .fullName("Nguyen Alice")
                .role(Role.USER)
                .reputationScore(42)
                .preferencesJson(Map.of("secretPref", "doNotExpose"))
                .createdAt(createdAt)
                .build();

        Page<User> pageResult = new PageImpl<>(
                List.of(user),
                PageRequest.of(0, 100, Sort.by(Sort.Direction.DESC, "createdAt")),
                1
        );
        when(userRepository.findAll(any(Pageable.class))).thenReturn(pageResult);
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(2L);
        when(userRepository.countByRole(Role.USER)).thenReturn(15L);
        when(userRepository.countByCreatedAtAfter(any(Instant.class))).thenReturn(4L);

        AdminUserListResponse response = adminUserService.listUsers("   ", " ", -5, 500);

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(userRepository).findAll(pageableCaptor.capture());
        Pageable captured = pageableCaptor.getValue();
        assertThat(captured.getPageNumber()).isEqualTo(0);
        assertThat(captured.getPageSize()).isEqualTo(100);
        assertThat(captured.getSort()).isEqualTo(Sort.by(Sort.Direction.DESC, "createdAt"));

        assertThat(response.page()).isEqualTo(0);
        assertThat(response.size()).isEqualTo(100);
        assertThat(response.totalElements()).isEqualTo(1L);
        assertThat(response.totalPages()).isEqualTo(1);
        assertThat(response.totalAdmins()).isEqualTo(2L);
        assertThat(response.totalUsers()).isEqualTo(15L);
        assertThat(response.newLast7Days()).isEqualTo(4L);

        assertThat(response.items()).hasSize(1);
        AdminUserResponse item = response.items().get(0);
        assertThat(item.id()).isEqualTo(userId);
        assertThat(item.email()).isEqualTo("alice@moodgo.vn");
        assertThat(item.fullName()).isEqualTo("Nguyen Alice");
        assertThat(item.role()).isEqualTo(Role.USER);
        assertThat(item.reputationScore()).isEqualTo(42);
        assertThat(item.createdAt()).isEqualTo(createdAt);

        List<String> componentNames = Arrays.stream(AdminUserResponse.class.getRecordComponents())
                .map(RecordComponent::getName)
                .toList();
        assertThat(componentNames).containsExactly(
                "id", "email", "fullName", "role", "reputationScore", "avatarUrl", "bio", "lastLoginAt", "createdAt"
        );
        assertThat(componentNames).doesNotContain("passwordHash", "preferencesJson");
    }

    @Test
    void listUsersShouldClampSizeBelowOneToOne() {
        Page<User> emptyPage = new PageImpl<>(List.of(), PageRequest.of(0, 1), 0);
        when(userRepository.findAll(any(Pageable.class))).thenReturn(emptyPage);
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(0L);
        when(userRepository.countByRole(Role.USER)).thenReturn(0L);
        when(userRepository.countByCreatedAtAfter(any(Instant.class))).thenReturn(0L);

        adminUserService.listUsers(null, null, 0, 0);

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(userRepository).findAll(pageableCaptor.capture());
        assertThat(pageableCaptor.getValue().getPageSize()).isEqualTo(1);
    }

    @Test
    void listUsersShouldFilterByRoleCaseInsensitively() {
        Page<User> emptyPage = new PageImpl<>(List.of(), PageRequest.of(0, 20), 0);
        when(userRepository.findByRole(eq(Role.ADMIN), any(Pageable.class))).thenReturn(emptyPage);
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(3L);
        when(userRepository.countByRole(Role.USER)).thenReturn(10L);
        when(userRepository.countByCreatedAtAfter(any(Instant.class))).thenReturn(1L);

        AdminUserListResponse response = adminUserService.listUsers(null, " admin ", 0, 20);

        verify(userRepository).findByRole(eq(Role.ADMIN), any(Pageable.class));
        assertThat(response.totalAdmins()).isEqualTo(3L);
        assertThat(response.totalUsers()).isEqualTo(10L);
    }

    @Test
    void listUsersShouldThrowIllegalArgumentExceptionWhenRoleIsInvalid() {
        assertThatThrownBy(() -> adminUserService.listUsers(null, "SUPERADMIN", 0, 20))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Vai trò không hợp lệ");

        verify(userRepository, never()).findAll(any(Pageable.class));
    }

    @Test
    void listUsersShouldEscapeWildcardsAndTruncateLongSearchKeyword() {
        Page<User> emptyPage = new PageImpl<>(List.of(), PageRequest.of(0, 20), 0);
        when(userRepository.searchByKeyword(any(String.class), any(Pageable.class))).thenReturn(emptyPage);
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(1L);
        when(userRepository.countByRole(Role.USER)).thenReturn(2L);
        when(userRepository.countByCreatedAtAfter(any(Instant.class))).thenReturn(0L);

        adminUserService.listUsers("  Ali%_!Ce  ", null, 0, 20);

        ArgumentCaptor<String> patternCaptor = ArgumentCaptor.forClass(String.class);
        verify(userRepository).searchByKeyword(patternCaptor.capture(), any(Pageable.class));
        assertThat(patternCaptor.getValue()).isEqualTo("%ali!%!_!!ce%");
    }

    @Test
    void listUsersShouldCombineRoleAndSearchAndTruncateSearchTo100Chars() {
        String longSearch = "A".repeat(150);
        Page<User> emptyPage = new PageImpl<>(List.of(), PageRequest.of(0, 20), 0);
        when(userRepository.searchByRoleAndKeyword(eq(Role.USER), any(String.class), any(Pageable.class)))
                .thenReturn(emptyPage);
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(1L);
        when(userRepository.countByRole(Role.USER)).thenReturn(5L);
        when(userRepository.countByCreatedAtAfter(any(Instant.class))).thenReturn(2L);

        adminUserService.listUsers(longSearch, "user", 1, 20);

        ArgumentCaptor<String> patternCaptor = ArgumentCaptor.forClass(String.class);
        verify(userRepository).searchByRoleAndKeyword(eq(Role.USER), patternCaptor.capture(), any(Pageable.class));
        assertThat(patternCaptor.getValue()).isEqualTo("%" + "a".repeat(100) + "%");
    }
}
