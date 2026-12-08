package com.tracex.dto;

import com.tracex.model.AuditLog;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/** Activity log page (pick-list #31): read-only view of the audit_logs collection for administrators. */
public final class AuditLogDtos {

    private AuditLogDtos() {
    }

    public static class AuditLogEntryDto {
        private String id;
        private String action;
        private String actorUsername;
        private String targetType;
        private String targetId;
        private String summary;
        private String reason;
        private Map<String, Object> before;
        private Map<String, Object> after;
        private Instant createdAt;

        public static AuditLogEntryDto from(AuditLog log) {
            AuditLogEntryDto dto = new AuditLogEntryDto();
            dto.id = log.getId();
            dto.action = log.getAction();
            dto.actorUsername = log.getActorUsername();
            dto.targetType = log.getTargetType();
            dto.targetId = log.getTargetId();
            dto.summary = log.getSummary();
            dto.reason = log.getReason();
            dto.before = log.getBefore();
            dto.after = log.getAfter();
            dto.createdAt = log.getCreatedAt();
            return dto;
        }

        public String getId() { return id; }
        public String getAction() { return action; }
        public String getActorUsername() { return actorUsername; }
        public String getTargetType() { return targetType; }
        public String getTargetId() { return targetId; }
        public String getSummary() { return summary; }
        public String getReason() { return reason; }
        public Map<String, Object> getBefore() { return before; }
        public Map<String, Object> getAfter() { return after; }
        public Instant getCreatedAt() { return createdAt; }
    }

    public static class AuditLogPageDto {
        private final List<AuditLogEntryDto> data;
        private final long total;
        private final int page;
        private final int limit;
        private final int count;
        private final List<String> actions;

        public AuditLogPageDto(List<AuditLogEntryDto> data, long total, int page, int limit, List<String> actions) {
            this.data = data;
            this.total = total;
            this.page = page;
            this.limit = limit;
            this.count = data.size();
            this.actions = actions;
        }

        public List<AuditLogEntryDto> getData() { return data; }
        public long getTotal() { return total; }
        public int getPage() { return page; }
        public int getLimit() { return limit; }
        public int getCount() { return count; }
        /** Every action name recorded so far, for the filter menu. */
        public List<String> getActions() { return actions; }
    }
}
