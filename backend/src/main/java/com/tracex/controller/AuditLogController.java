package com.tracex.controller;

import com.tracex.dto.ApiResponse;
import com.tracex.dto.AuditLogDtos;
import com.tracex.security.Roles;
import com.tracex.service.AuditService;
import com.tracex.util.RequestIdContext;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/** Activity log (pick-list #31): who changed what, read from the audit log the backend already writes. */
@RestController
@RequestMapping("/api/v1/audit-logs")
public class AuditLogController {

    private final AuditService auditService;

    public AuditLogController(AuditService auditService) {
        this.auditService = auditService;
    }

    @PreAuthorize(Roles.ADMIN)
    @GetMapping
    public ApiResponse<AuditLogDtos.AuditLogPageDto> listLogs(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String targetId,
            @Parameter(description = "Part of a username, ignoring case")
            @RequestParam(required = false) String actor,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.ok(auditService.listLogs(page, limit, action, targetType, targetId, actor, from, to),
                RequestIdContext.getOrCreate());
    }
}
