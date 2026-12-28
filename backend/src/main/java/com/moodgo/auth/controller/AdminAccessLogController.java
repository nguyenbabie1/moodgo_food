package com.moodgo.auth.controller;

import com.moodgo.auth.dto.AdminAccessLogListResponse;
import com.moodgo.auth.service.AccessLogService;
import com.moodgo.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/access-logs")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Access Logs", description = "Admin view of user authentication and profile access history")
@SecurityRequirement(name = "bearerAuth")
public class AdminAccessLogController {

    private final AccessLogService accessLogService;

    @GetMapping
    @Operation(summary = "List user access logs with search, action filter, pagination, and 24h KPIs")
    public ResponseEntity<ApiResponse<AdminAccessLogListResponse>> listAccessLogs(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String action,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        AdminAccessLogListResponse response = accessLogService.listAdminAccessLogs(search, action, page, size);
        return ResponseEntity.ok(ApiResponse.ok("Lấy lịch sử truy cập thành công", response));
    }
}
