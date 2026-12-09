package com.tracex.service;

public interface EmailService {

    void sendInviteEmail(String toEmail, String name, String inviteToken);

    /** The activation code email also tells the person their username (audit P0-4). */
    void sendActivationOtpEmail(String toEmail, String name, String username, String rawOtp);

    void sendPasswordResetOtpEmail(String toEmail, String name, String rawOtp);
}
