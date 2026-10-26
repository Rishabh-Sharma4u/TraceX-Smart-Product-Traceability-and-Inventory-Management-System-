package com.tracex.dto;

/** Inspection assignments (pick-list #6): who a batch is given to, and who can be picked. */
public final class InspectorAssignmentDtos {

    private InspectorAssignmentDtos() {}

    /** {@code inspectorId} null or blank clears the assignment. */
    public static class AssignInspectorDto {
        private String inspectorId;

        public AssignInspectorDto() {}
        public AssignInspectorDto(String inspectorId) { this.inspectorId = inspectorId; }

        public String getInspectorId() { return inspectorId; }
        public void setInspectorId(String inspectorId) { this.inspectorId = inspectorId; }
    }

    public static class InspectorOptionDto {
        private String id;
        private String username;
        private String name;

        public InspectorOptionDto() {}
        public InspectorOptionDto(String id, String username, String name) {
            this.id = id;
            this.username = username;
            this.name = name;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getUsername() { return username; }
        public void setUsername(String username) { this.username = username; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
    }
}
