package com.tracex.dto;

/** Whether the one-time owner setup is open: no owner yet, and a setup code is configured on the server. */
public class SetupStatusDto {

    private boolean setupRequired;
    private boolean setupEnabled;

    public SetupStatusDto() {
    }

    public SetupStatusDto(boolean setupRequired, boolean setupEnabled) {
        this.setupRequired = setupRequired;
        this.setupEnabled = setupEnabled;
    }

    public boolean isSetupRequired() { return setupRequired; }
    public void setSetupRequired(boolean setupRequired) { this.setupRequired = setupRequired; }

    public boolean isSetupEnabled() { return setupEnabled; }
    public void setSetupEnabled(boolean setupEnabled) { this.setupEnabled = setupEnabled; }
}
