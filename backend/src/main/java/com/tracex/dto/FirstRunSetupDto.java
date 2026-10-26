package com.tracex.dto;

/** The one-time owner account (pick-list #5). Checked in SetupService so every refusal reads the same way. */
public class FirstRunSetupDto {

    private String setupCode;
    private String name;
    private String username;
    private String email;
    private String password;

    public FirstRunSetupDto() {
    }

    public String getSetupCode() { return setupCode; }
    public void setSetupCode(String setupCode) { this.setupCode = setupCode; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
}
