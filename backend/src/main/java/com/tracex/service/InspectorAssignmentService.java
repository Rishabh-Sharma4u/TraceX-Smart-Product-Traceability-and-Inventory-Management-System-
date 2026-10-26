package com.tracex.service;

import com.tracex.dto.BatchDetailDto;
import com.tracex.dto.InspectorAssignmentDtos.InspectorOptionDto;
import com.tracex.exception.ApiException;
import com.tracex.exception.ErrorCode;
import com.tracex.exception.ResourceNotFoundException;
import com.tracex.exception.ValidationException;
import com.tracex.model.Batch;
import com.tracex.model.Role;
import com.tracex.model.User;
import com.tracex.repository.BatchRepository;
import com.tracex.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.Comparator;
import java.util.List;

/**
 * Inspection assignments (pick-list #6). A manager gives a batch to one quality inspector; from then on only
 * that inspector (or an administrator) may record its inspection. Unassigned batches stay open to every inspector.
 */
@Service
public class InspectorAssignmentService {

    private final BatchRepository batchRepository;
    private final UserRepository userRepository;
    private final BatchService batchService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final Clock clock;

    public InspectorAssignmentService(BatchRepository batchRepository, UserRepository userRepository,
                                      BatchService batchService, AuditService auditService,
                                      NotificationService notificationService, Clock clock) {
        this.batchRepository = batchRepository;
        this.userRepository = userRepository;
        this.batchService = batchService;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    /** Active quality inspectors, by name, for the assign picker. */
    public List<InspectorOptionDto> listInspectors() {
        return userRepository.findAllByIsActiveTrueAndIsDeletedFalse().stream()
                .filter(u -> u.getRole() == Role.QUALITY_INSPECTOR)
                .map(u -> new InspectorOptionDto(u.getId(), u.getUsername(), displayName(u)))
                .sorted(Comparator.comparing(InspectorOptionDto::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public BatchDetailDto assign(String batchId, String inspectorId, User actor) {
        Batch batch = batchRepository.findById(batchId).orElseThrow(() -> new ResourceNotFoundException("Batch not found"));
        if (batch.isDeleted()) {
            throw new ResourceNotFoundException("Batch not found");
        }
        if ("DISPATCHED".equals(batch.getLifecycleState())) {
            throw new ApiException(ErrorCode.CONFLICT, "This batch has been dispatched, so it no longer needs an inspector",
                    HttpStatus.CONFLICT);
        }

        Batch.InspectorAssignment previous = batch.getInspectorAssignment();
        String wanted = inspectorId != null ? inspectorId.trim() : "";

        if (wanted.isEmpty()) {
            if (previous == null) {
                return batchService.mapToDetail(batch);
            }
            batch.setInspectorAssignment(null);
            Batch saved = batchRepository.save(batch);
            auditService.record(actor.getId(), actor.getUsername(), "BATCH_INSPECTOR_UNASSIGNED", "BATCH", saved.getId(),
                    "Inspector " + previous.getUsername() + " removed from batch " + saved.getBatchCode());
            notificationService.broadcastChange("batch:updated", saved.getId());
            return batchService.mapToDetail(saved);
        }

        User inspector = userRepository.findById(wanted)
                .filter(u -> u.isActive() && !u.isDeleted() && u.getRole() == Role.QUALITY_INSPECTOR)
                .orElseThrow(() -> new ValidationException("inspectorId", "Choose an active quality inspector"));

        if (previous != null && inspector.getId().equals(previous.getUserId())) {
            return batchService.mapToDetail(batch);
        }

        batch.setInspectorAssignment(new Batch.InspectorAssignment(inspector.getId(), inspector.getUsername(),
                displayName(inspector), actor.getUsername(), clock.instant()));
        Batch saved = batchRepository.save(batch);

        auditService.record(actor.getId(), actor.getUsername(), "BATCH_INSPECTOR_ASSIGNED", "BATCH", saved.getId(),
                "Batch " + saved.getBatchCode() + " assigned to inspector " + inspector.getUsername()
                        + (previous != null ? " (was " + previous.getUsername() + ")" : ""));
        notificationService.inspectionAssigned(actor, inspector.getId(), saved.getId(), saved.getBatchCode(), saved.getProductName());
        notificationService.broadcastChange("batch:updated", saved.getId());
        return batchService.mapToDetail(saved);
    }

    /** Called before an inspection is saved. Admins and super-admins may always inspect. */
    public static void checkMayInspect(Batch batch, User actor) {
        Batch.InspectorAssignment assignment = batch.getInspectorAssignment();
        if (assignment == null || actor.isSuperAdmin() || actor.getRole() != Role.QUALITY_INSPECTOR) {
            return;
        }
        if (!actor.getId().equals(assignment.getUserId())) {
            String who = assignment.getName() != null ? assignment.getName() : assignment.getUsername();
            throw new ApiException(ErrorCode.RBAC_INSUFFICIENT,
                    "This batch is assigned to " + who + ". Ask a manager to reassign it to you.", HttpStatus.FORBIDDEN);
        }
    }

    private static String displayName(User u) {
        return u.getName() != null && !u.getName().isBlank() ? u.getName() : u.getUsername();
    }
}
