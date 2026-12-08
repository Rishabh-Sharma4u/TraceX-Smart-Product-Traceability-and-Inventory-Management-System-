package com.tracex.service;

import com.tracex.dto.AuditLogDtos;
import com.tracex.exception.ValidationException;
import com.tracex.model.AuditLog;
import com.tracex.model.User;
import com.tracex.repository.AuditLogRepository;
import com.tracex.repository.UserRepository;
import com.tracex.util.RequestIdContext;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.regex.Pattern;
import java.util.List;
import java.util.Map;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final Clock clock;
    private final MongoTemplate mongoTemplate;

    /** Largest page the activity log returns. */
    public static final int MAX_LOG_PAGE_SIZE = 200;

    public AuditService(AuditLogRepository auditLogRepository, UserRepository userRepository, Clock clock,
                        MongoTemplate mongoTemplate) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
        this.clock = clock;
        this.mongoTemplate = mongoTemplate;
    }

    public AuditLog record(User actor, String action, String targetType, String targetId, String summary) {
        String actorId = actor != null ? actor.getId() : "system";
        String actorUsername = actor != null ? actor.getUsername() : "system";
        return record(actorId, actorUsername, action, targetType, targetId, summary, null, null, null);
    }

    public AuditLog record(String actorId, String actorUsername, String action, String targetType, String targetId, String summary) {
        return record(actorId, actorUsername, action, targetType, targetId, summary, null, null, null);
    }

    public AuditLog record(String actorId, String actorUsername, String action, String targetType, String targetId,
                           String summary, Map<String, Object> before, Map<String, Object> after, String reason) {
        AuditLog log = new AuditLog();
        log.setAction(action);
        // M8 (Phase 13): callers that only know the username (batch actions) no longer record "anonymous"
        if (actorId == null && actorUsername != null) {
            actorId = userRepository.findByUsername(actorUsername).map(User::getId).orElse(null);
        }
        log.setActorId(actorId != null ? actorId : "anonymous");
        log.setActorUsername(actorUsername != null ? actorUsername : "anonymous");
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setSummary(sanitizeSummary(summary));
        log.setBefore(before);
        log.setAfter(after);
        log.setReason(reason);
        log.setRequestId(RequestIdContext.getOrCreate());
        log.setCreatedAt(clock.instant()); // SPEC §3.1: time comes from the injected Clock

        return auditLogRepository.save(log);
    }

    /**
     * Activity log page (pick-list #31), newest first. {@code from} and {@code to} are inclusive business
     * dates in the configured business timezone; {@code actor} matches part of a username, ignoring case.
     */
    public AuditLogDtos.AuditLogPageDto listLogs(int page, int limit, String action, String targetType, String targetId,
                                                 String actor, LocalDate from, LocalDate to) {
        if (page < 1) throw new ValidationException("page", "page must be 1 or more");
        if (limit < 1 || limit > MAX_LOG_PAGE_SIZE) {
            throw new ValidationException("limit", "limit must be between 1 and " + MAX_LOG_PAGE_SIZE);
        }
        if (from != null && to != null && from.isAfter(to)) {
            throw new ValidationException("to", "to must be on or after from");
        }

        List<Criteria> filters = new ArrayList<>();
        if (action != null && !action.isBlank()) {
            filters.add(Criteria.where("action").is(action.trim().toUpperCase()));
        }
        if (targetType != null && !targetType.isBlank()) {
            filters.add(Criteria.where("targetType").is(targetType.trim().toUpperCase()));
        }
        if (targetId != null && !targetId.isBlank()) {
            filters.add(Criteria.where("targetId").is(targetId.trim()));
        }
        if (actor != null && !actor.isBlank()) {
            filters.add(Criteria.where("actorUsername").regex(Pattern.quote(actor.trim()), "i"));
        }
        if (from != null || to != null) {
            ZoneId zone = clock.getZone();
            Criteria range = Criteria.where("createdAt");
            if (from != null) range = range.gte(from.atStartOfDay(zone).toInstant());
            if (to != null) range = range.lt(to.plusDays(1).atStartOfDay(zone).toInstant());
            filters.add(range);
        }

        Query query = filters.isEmpty() ? new Query() : new Query(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        long total = mongoTemplate.count(query, AuditLog.class);
        query.with(Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("_id")));
        query.skip((long) (page - 1) * limit).limit(limit);
        List<AuditLogDtos.AuditLogEntryDto> rows = mongoTemplate.find(query, AuditLog.class).stream()
                .map(AuditLogDtos.AuditLogEntryDto::from)
                .toList();

        List<String> actions = mongoTemplate.findDistinct(new Query(), "action", AuditLog.class, String.class).stream()
                .filter(a -> a != null && !a.isBlank())
                .sorted()
                .toList();
        return new AuditLogDtos.AuditLogPageDto(rows, total, page, limit, actions);
    }

    public List<AuditLog> getAllAuditLogs() {
        return auditLogRepository.findAllByOrderByCreatedAtDesc();
    }

    public List<AuditLog> getLogsByTarget(String targetId) {
        return auditLogRepository.findByTargetIdOrderByCreatedAtDesc(targetId);
    }

    public List<AuditLog> getLogsByActor(String actorId) {
        return auditLogRepository.findByActorIdOrderByCreatedAtDesc(actorId);
    }

    public List<AuditLog> getLogsByAction(String action) {
        return auditLogRepository.findByActionOrderByCreatedAtDesc(action);
    }

    private String sanitizeSummary(String summary) {
        if (summary == null) {
            return "";
        }
        // Protect against accidental inclusion of sensitive keywords/hashes
        return summary.replaceAll("(?i)(password|otp|token|secret)[=:]\\s*[^,\\s]+", "$1=[REDACTED]");
    }
}
