package com.tracex.controller;

import com.tracex.dto.ApiResponse;
import com.tracex.dto.RecallDtos.RecallCloseRequest;
import com.tracex.dto.RecallDtos.RecallCreateRequest;
import com.tracex.dto.RecallDtos.RecallDto;
import com.tracex.dto.RecallDtos.RecallPreviewDto;
import com.tracex.dto.RecallDtos.RecallPreviewRequest;
import com.tracex.dto.RecallDtos.RecallSummaryDto;
import com.tracex.dto.RecallDtos.ShipmentContactRequest;
import com.tracex.security.Roles;
import com.tracex.security.UserPrincipal;
import com.tracex.service.RecallService;
import com.tracex.util.RequestIdContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Recall centre (pick-list #7). Every signed-in role can read recalls; the quality team (quality inspectors,
 * managers, administrators) starts them; dispatch coordinators also record buyer contact; managers and
 * administrators close them.
 */
@RestController
@RequestMapping("/api/v1/recalls")
public class RecallController {

    private final RecallService recallService;

    public RecallController(RecallService recallService) {
        this.recallService = recallService;
    }

    @GetMapping
    public ApiResponse<List<RecallSummaryDto>> list(@RequestParam(required = false) String status) {
        return ApiResponse.ok(recallService.list(status), RequestIdContext.getOrCreate());
    }

    @GetMapping("/{id}")
    public ApiResponse<RecallDto> get(@PathVariable String id) {
        return ApiResponse.ok(recallService.get(id), RequestIdContext.getOrCreate());
    }

    @PreAuthorize(Roles.REPORT_HANDLERS)
    @PostMapping("/preview")
    public ApiResponse<RecallPreviewDto> preview(@RequestBody(required = false) RecallPreviewRequest body,
                                                 @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(recallService.preview(principal.getUser(), body), RequestIdContext.getOrCreate());
    }

    @PreAuthorize(Roles.REPORT_HANDLERS)
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResponseEntity<ApiResponse<RecallDto>> start(@RequestBody(required = false) RecallCreateRequest body,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        RecallDto created = recallService.start(principal.getUser(), body);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created, RequestIdContext.getOrCreate()));
    }

    @PreAuthorize(Roles.RECALL_WORKERS)
    @PatchMapping("/{id}/shipments/{shipmentId}")
    public ApiResponse<RecallDto> markContacted(@PathVariable String id, @PathVariable String shipmentId,
                                                @RequestBody(required = false) ShipmentContactRequest body,
                                                @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(recallService.markContacted(principal.getUser(), id, shipmentId, body == null ? null : body.contacted()),
                RequestIdContext.getOrCreate());
    }

    @PreAuthorize(Roles.MANAGERS)
    @PatchMapping("/{id}/close")
    public ApiResponse<RecallDto> close(@PathVariable String id, @RequestBody(required = false) RecallCloseRequest body,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(recallService.close(principal.getUser(), id, body), RequestIdContext.getOrCreate());
    }
}
