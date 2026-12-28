package com.moodgo.auth.service;

import com.moodgo.auth.dto.AdminAccessLogListResponse;
import com.moodgo.auth.entity.UserAccessLog;
import com.moodgo.auth.repository.UserAccessLogRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.mock.web.MockHttpServletRequest;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AccessLogServiceTest {

    @Mock
    private UserAccessLogRepository accessLogRepository;

    @InjectMocks
    private AccessLogService accessLogService;

    @Test
    void parseDeviceLabelShouldDetectCommonBrowsersAndOs() {
        assertThat(accessLogService.parseDeviceLabel(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"
        )).isEqualTo("Chrome · Windows");

        assertThat(accessLogService.parseDeviceLabel(
                "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"
        )).isEqualTo("Safari · iPhone");

        assertThat(accessLogService.parseDeviceLabel(null)).isEqualTo("Không rõ thiết bị");
    }

    @Test
    void extractClientIpShouldPreferFirstForwardedForIp() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-Forwarded-For", "203.0.113.10, 10.0.0.1");
        req.setRemoteAddr("127.0.0.1");

        assertThat(accessLogService.extractClientIp(req)).isEqualTo("203.0.113.10");
    }

    @Test
    void listAdminAccessLogsShouldEscapeLikeAndReturnKpis() {
        UserAccessLog log = UserAccessLog.builder()
                .id(10L)
                .userId(UUID.randomUUID())
                .email("a_b%c@moodgo.vn")
                .action("LOGIN_FAILED")
                .ipAddress("1.2.3.4")
                .userAgent("Mozilla/5.0 (Windows NT 10.0) Edg/120.0")
                .path("/api/auth/login")
                .statusCode((short) 401)
                .createdAt(Instant.now())
                .build();

        when(accessLogRepository.searchByActionAndKeyword(eq("LOGIN_FAILED"), eq("%a!_b!%c%"), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(log)));
        when(accessLogRepository.countByCreatedAtAfter(any(Instant.class))).thenReturn(12L);
        when(accessLogRepository.countByActionAndCreatedAtAfter(eq("LOGIN_FAILED"), any(Instant.class))).thenReturn(3L);
        when(accessLogRepository.countDistinctActiveUsersSince(any(Instant.class))).thenReturn(5L);

        AdminAccessLogListResponse res = accessLogService.listAdminAccessLogs("a_b%c", "login_failed", 0, 20);

        assertThat(res.items()).hasSize(1);
        assertThat(res.items().get(0).deviceLabel()).isEqualTo("Edge · Windows");
        assertThat(res.totalToday()).isEqualTo(12L);
        assertThat(res.failedLogins24h()).isEqualTo(3L);
        assertThat(res.activeUsers24h()).isEqualTo(5L);
        verify(accessLogRepository).searchByActionAndKeyword(eq("LOGIN_FAILED"), eq("%a!_b!%c%"), any(Pageable.class));
    }

    @Test
    void listAdminAccessLogsShouldRejectUnknownActionFilter() {
        assertThatThrownBy(() -> accessLogService.listAdminAccessLogs(null, "DROP_TABLE", 0, 20))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
