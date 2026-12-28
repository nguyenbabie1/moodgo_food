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
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private AccessLogService accessLogService;

    @InjectMocks
    private AuthService authService;

    @Test
    void registerShouldNormalizeEmailHashPasswordAssignUserRoleAndReturnToken() {
        UUID savedId = UUID.randomUUID();
        RegisterRequest request = new RegisterRequest("  Alice@MoodGo.VN ", "StrongPass123", "  Nguyen Alice  ");

        when(userRepository.existsByEmail("alice@moodgo.vn")).thenReturn(false);
        when(passwordEncoder.encode("StrongPass123")).thenReturn("$2a$10$hashedPassword");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User u = invocation.getArgument(0);
            u.setId(savedId);
            return u;
        });
        when(jwtService.generateToken(savedId, "alice@moodgo.vn", Role.USER)).thenReturn("jwt-token-123");

        AuthResponse response = authService.register(request);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User persisted = userCaptor.getValue();

        assertThat(persisted.getEmail()).isEqualTo("alice@moodgo.vn");
        assertThat(persisted.getPasswordHash()).isEqualTo("$2a$10$hashedPassword");
        assertThat(persisted.getFullName()).isEqualTo("Nguyen Alice");
        assertThat(persisted.getRole()).isEqualTo(Role.USER);
        assertThat(persisted.getReputationScore()).isEqualTo(0);

        assertThat(response.accessToken()).isEqualTo("jwt-token-123");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.user().id()).isEqualTo(savedId);
        assertThat(response.user().email()).isEqualTo("alice@moodgo.vn");
        assertThat(response.user().role()).isEqualTo(Role.USER);
    }

    @Test
    void registerShouldThrowDuplicateResourceExceptionWhenEmailExists() {
        RegisterRequest request = new RegisterRequest("existing@moodgo.vn", "StrongPass123", "Existing User");
        when(userRepository.existsByEmail("existing@moodgo.vn")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(request))
                .isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("Email");

        verify(userRepository, never()).save(any());
    }

    @Test
    void loginShouldReturnAuthResponseWhenCredentialsAreValid() {
        UUID userId = UUID.randomUUID();
        User user = User.builder()
                .id(userId)
                .email("alice@moodgo.vn")
                .passwordHash("$2a$10$hashedPassword")
                .fullName("Nguyen Alice")
                .role(Role.USER)
                .reputationScore(15)
                .build();

        when(userRepository.findByEmail("alice@moodgo.vn")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("StrongPass123", "$2a$10$hashedPassword")).thenReturn(true);
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtService.generateToken(userId, "alice@moodgo.vn", Role.USER)).thenReturn("jwt-login-token");

        AuthResponse response = authService.login(new LoginRequest("ALICE@moodgo.vn", "StrongPass123"));

        assertThat(response.accessToken()).isEqualTo("jwt-login-token");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.user().reputationScore()).isEqualTo(15);
        assertThat(user.getLastLoginAt()).isNotNull();
        verify(accessLogService).record(userId, "alice@moodgo.vn", AccessLogService.ACTION_LOGIN_SUCCESS, null, null, "/api/auth/login", 200);
    }

    @Test
    void loginShouldThrowBadCredentialsWhenPasswordDoesNotMatch() {
        User user = User.builder()
                .id(UUID.randomUUID())
                .email("alice@moodgo.vn")
                .passwordHash("$2a$10$hashedPassword")
                .fullName("Nguyen Alice")
                .role(Role.USER)
                .reputationScore(0)
                .build();

        when(userRepository.findByEmail("alice@moodgo.vn")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("WrongPass", "$2a$10$hashedPassword")).thenReturn(false);

        assertThatThrownBy(() -> authService.login(new LoginRequest("alice@moodgo.vn", "WrongPass")))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void loginShouldThrowBadCredentialsWhenEmailNotFound() {
        when(userRepository.findByEmail("missing@moodgo.vn")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(new LoginRequest("missing@moodgo.vn", "StrongPass123")))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void getCurrentUserShouldReturnProfileWhenUserExists() {
        UUID userId = UUID.randomUUID();
        User user = User.builder()
                .id(userId)
                .email("alice@moodgo.vn")
                .fullName("Nguyen Alice")
                .role(Role.USER)
                .reputationScore(20)
                .build();

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        UserProfileResponse profile = authService.getCurrentUser(userId);

        assertThat(profile.id()).isEqualTo(userId);
        assertThat(profile.email()).isEqualTo("alice@moodgo.vn");
        assertThat(profile.fullName()).isEqualTo("Nguyen Alice");
        assertThat(profile.role()).isEqualTo(Role.USER);
        assertThat(profile.reputationScore()).isEqualTo(20);
    }

    @Test
    void getCurrentUserShouldThrowResourceNotFoundWhenUserMissing() {
        UUID missingId = UUID.randomUUID();
        when(userRepository.findById(missingId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.getCurrentUser(missingId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void updateProfileShouldSaveValidMediaAvatarAndRejectUnsafeUrls() {
        UUID userId = UUID.randomUUID();
        User user = User.builder()
                .id(userId)
                .email("alice@moodgo.vn")
                .fullName("Old Name")
                .role(Role.USER)
                .reputationScore(10)
                .build();

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        String validAvatar = "/api/media/11111111-2222-3333-4444-555555555555.webp";
        UserProfileResponse updated = authService.updateProfile(
                userId,
                new UpdateProfileRequest("  New Name  ", "  Thích phở Hà Nội  ", validAvatar),
                "1.2.3.4",
                "Chrome"
        );

        assertThat(updated.fullName()).isEqualTo("New Name");
        assertThat(updated.bio()).isEqualTo("Thích phở Hà Nội");
        assertThat(updated.avatarUrl()).isEqualTo(validAvatar);
        verify(accessLogService).record(userId, "alice@moodgo.vn", AccessLogService.ACTION_PROFILE_UPDATE, "1.2.3.4", "Chrome", "/api/auth/me", 200);

        assertThatThrownBy(() -> authService.updateProfile(
                userId,
                new UpdateProfileRequest("New Name", null, "javascript:alert(1)")
        )).isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(() -> authService.updateProfile(
                userId,
                new UpdateProfileRequest("New Name", null, "http://insecure.example.com/a.jpg")
        )).isInstanceOf(IllegalArgumentException.class);
    }
}
