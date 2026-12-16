package com.moodgo.auth.security;

import com.moodgo.auth.entity.Role;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String VALID_SECRET = "moodgo_test_jwt_secret_key_with_at_least_32_bytes_length";
    private static final long ONE_HOUR_MS = 3_600_000L;

    @Test
    void constructorShouldRejectSecretShorterThan32Bytes() {
        assertThatThrownBy(() -> new JwtService("too_short_secret", ONE_HOUR_MS))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("32 bytes");
    }

    @Test
    void constructorShouldRejectBlankSecret() {
        assertThatThrownBy(() -> new JwtService("   ", ONE_HOUR_MS))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("must not be blank");
    }

    @Test
    void generateAndValidateTokenShouldSucceedForMatchingUser() {
        JwtService jwtService = new JwtService(VALID_SECRET, ONE_HOUR_MS);
        UUID userId = UUID.randomUUID();
        String email = "alice@moodgo.vn";
        UserDetails principal = new UserPrincipal(userId, email, "hashed", "Alice", Role.USER, 0);

        String token = jwtService.generateToken(userId, email, Role.USER);

        assertThat(token).isNotBlank();
        assertThat(jwtService.extractSubject(token)).isEqualTo(email);
        assertThat(jwtService.extractEmail(token)).isEqualTo(email);
        assertThat(jwtService.extractUserId(token)).isEqualTo(userId);
        assertThat(jwtService.isTokenValid(token, principal)).isTrue();
    }

    @Test
    void isTokenValidShouldReturnFalseForDifferentUser() {
        JwtService jwtService = new JwtService(VALID_SECRET, ONE_HOUR_MS);
        UUID userId = UUID.randomUUID();
        String token = jwtService.generateToken(userId, "alice@moodgo.vn", Role.USER);
        UserDetails otherUser = new UserPrincipal(UUID.randomUUID(), "bob@moodgo.vn", "hashed", "Bob", Role.USER, 0);

        assertThat(jwtService.isTokenValid(token, otherUser)).isFalse();
    }

    @Test
    void isTokenValidShouldReturnFalseForTamperedOrMalformedToken() {
        JwtService jwtService = new JwtService(VALID_SECRET, ONE_HOUR_MS);
        UUID userId = UUID.randomUUID();
        String email = "alice@moodgo.vn";
        UserDetails principal = new UserPrincipal(userId, email, "hashed", "Alice", Role.USER, 0);

        String token = jwtService.generateToken(userId, email, Role.USER);
        String tamperedToken = token.substring(0, token.length() - 4) + "xxxx";

        assertThat(jwtService.isTokenValid(tamperedToken, principal)).isFalse();
        assertThat(jwtService.isTokenValid("not.a.jwt", principal)).isFalse();
    }

    @Test
    void isTokenValidShouldReturnFalseForExpiredToken() throws InterruptedException {
        JwtService shortLivedJwtService = new JwtService(VALID_SECRET, 10L);
        UUID userId = UUID.randomUUID();
        String email = "alice@moodgo.vn";
        UserDetails principal = new UserPrincipal(userId, email, "hashed", "Alice", Role.USER, 0);

        String token = shortLivedJwtService.generateToken(userId, email, Role.USER);
        Thread.sleep(30L);

        assertThat(shortLivedJwtService.isTokenValid(token, principal)).isFalse();
    }
}
