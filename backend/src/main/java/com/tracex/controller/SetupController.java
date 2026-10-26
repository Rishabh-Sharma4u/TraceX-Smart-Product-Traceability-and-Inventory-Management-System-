package com.tracex.controller;

import com.tracex.dto.ApiResponse;
import com.tracex.dto.FirstRunSetupDto;
import com.tracex.dto.SetupStatusDto;
import com.tracex.security.RateLimiter;
import com.tracex.service.SetupService;
import com.tracex.util.RequestIdContext;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** One-time owner setup for a fresh install (pick-list #5). Public, because nobody can sign in yet. */
@RestController
@RequestMapping("/api/v1/setup")
public class SetupController {

    private final SetupService setupService;
    private final RateLimiter rateLimiter;

    public SetupController(SetupService setupService, RateLimiter rateLimiter) {
        this.setupService = setupService;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/status")
    public ApiResponse<SetupStatusDto> status() {
        return ApiResponse.ok(setupService.status(), RequestIdContext.getOrCreate());
    }

    @PostMapping
    public ResponseEntity<ApiResponse<Map<String, String>>> createOwner(
            @RequestBody(required = false) FirstRunSetupDto dto,
            HttpServletRequest request) {
        String username = setupService.createOwner(dto, rateLimiter.resolveClientIp(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("username", username),
                "Owner account created. Sign in to continue.", RequestIdContext.getOrCreate()));
    }
}
