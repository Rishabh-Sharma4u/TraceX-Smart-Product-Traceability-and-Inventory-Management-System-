package com.tracex.dto;

/**
 * An administrator adds someone directly (pick-list #5). Checked in AccessRequestService rather than with
 * annotations, so a role without permission gets 403 before any field is looked at.
 */
public class InviteMemberDto {

    private String name;
    private String email;
    private String role;

    public InviteMemberDto() {
    }

    public InviteMemberDto(String name, String email, String role) {
        this.name = name;
        this.email = email;
        this.role = role;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
}
