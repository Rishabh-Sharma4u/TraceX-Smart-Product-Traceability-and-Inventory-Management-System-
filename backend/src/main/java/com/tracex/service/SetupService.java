package com.tracex.service;

import com.tracex.dto.FieldErrorDto;
import com.tracex.dto.FirstRunSetupDto;
import com.tracex.dto.SetupStatusDto;
import com.tracex.exception.ApiException;
import com.tracex.exception.ErrorCode;
import com.tracex.exception.RateLimitException;
import com.tracex.exception.ValidationException;
import com.tracex.model.Role;
import com.tracex.model.User;
import com.tracex.repository.UserRepository;
import com.tracex.security.RateLimiter;
import org.bson.Document;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * First-run setup (pick-list #5). A fresh production install has no accounts, because the demo seed is off
 * there. The person who deploys TraceX sets TRACEX_SETUP_CODE on the server, opens /setup once, and creates
 * the owner (super-admin) account with that code. After that the page locks for good: everyone else joins
 * through an access request or an invitation from an administrator.
 */
@Service
public class SetupService {

    static final String LOCK_COLLECTION = "setup_lock";
    static final String LOCK_ID = "owner";
    private static final Duration RATE_WINDOW = Duration.ofMinutes(15);
    private static final Pattern USERNAME = Pattern.compile("^[a-z0-9][a-z0-9._-]{2,29}$");
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final UserRepository userRepository;
    private final MongoTemplate mongoTemplate;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final RateLimiter rateLimiter;
    private final Clock clock;
    private final String setupCode;
    private final int rateLimit;

    public SetupService(UserRepository userRepository, MongoTemplate mongoTemplate, PasswordEncoder passwordEncoder,
                        AuditService auditService, RateLimiter rateLimiter, Clock clock,
                        @Value("${tracex.setup.code:}") String setupCode,
                        @Value("${tracex.rate-limit.setup:5}") int rateLimit) {
        this.userRepository = userRepository;
        this.mongoTemplate = mongoTemplate;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
        this.setupCode = setupCode == null ? "" : setupCode.trim();
        this.rateLimit = rateLimit;
    }

    public SetupStatusDto status() {
        return new SetupStatusDto(isSetupRequired(), !setupCode.isEmpty());
    }

    private boolean isSetupRequired() {
        boolean locked = mongoTemplate.exists(Query.query(Criteria.where("_id").is(LOCK_ID)), LOCK_COLLECTION);
        return !locked && userRepository.countByIsSuperAdminTrueAndIsActiveTrueAndIsDeletedFalse() == 0;
    }

    public String createOwner(FirstRunSetupDto dto, String clientIp) {
        if (!rateLimiter.allowRequest("setup:" + (clientIp != null ? clientIp : "unknown"), rateLimit, RATE_WINDOW)) {
            throw new RateLimitException("Too many setup attempts. Please try again later.");
        }
        if (setupCode.isEmpty()) {
            throw new ApiException(ErrorCode.NOT_FOUND, "Setup is turned off on this server. Set TRACEX_SETUP_CODE to enable it.", HttpStatus.NOT_FOUND);
        }
        if (!isSetupRequired()) {
            throw new ApiException(ErrorCode.CONFLICT, "Setup is already complete. Sign in instead.", HttpStatus.CONFLICT);
        }
        String given = dto != null && dto.getSetupCode() != null ? dto.getSetupCode().trim() : "";
        if (!MessageDigest.isEqual(given.getBytes(StandardCharsets.UTF_8), setupCode.getBytes(StandardCharsets.UTF_8))) {
            throw new ValidationException("setupCode", "The setup code is not correct");
        }

        String name = dto.getName() != null ? dto.getName().trim() : "";
        String username = dto.getUsername() != null ? dto.getUsername().trim().toLowerCase() : "";
        String email = dto.getEmail() != null ? dto.getEmail().trim().toLowerCase() : "";
        String password = dto.getPassword() != null ? dto.getPassword() : "";
        List<FieldErrorDto> errors = new ArrayList<>();
        if (name.length() < 2 || name.length() > 100) {
            errors.add(new FieldErrorDto("name", "Name must be 2 to 100 characters"));
        }
        if (!USERNAME.matcher(username).matches()) {
            errors.add(new FieldErrorDto("username", "Use 3 to 30 lowercase letters, numbers, dots, dashes or underscores"));
        }
        if (email.length() > 254 || !EMAIL.matcher(email).matches()) {
            errors.add(new FieldErrorDto("email", "Enter a valid email address"));
        }
        if (password.length() < 12) {
            errors.add(new FieldErrorDto("password", "The owner password must be at least 12 characters long"));
        }
        if (!errors.isEmpty()) {
            throw new ValidationException(errors);
        }
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new ValidationException("username", "This username is taken");
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ValidationException("email", "An account with this email already exists");
        }

        // The lock is written first: of two setups sent at once, only one gets past this insert
        try {
            mongoTemplate.insert(new Document("_id", LOCK_ID).append("createdAt", clock.instant().toString()), LOCK_COLLECTION);
        } catch (DuplicateKeyException e) {
            throw new ApiException(ErrorCode.CONFLICT, "Setup is already complete. Sign in instead.", HttpStatus.CONFLICT);
        }

        User owner = new User(username, passwordEncoder.encode(password), name, email, Role.ADMIN, true);
        owner.setActive(true);
        owner.setEmailVerified(true);
        owner.setCreatedAt(clock.instant());
        owner.setUpdatedAt(clock.instant());
        User saved = userRepository.save(owner);

        auditService.record(saved, "SETUP_COMPLETED", "USER", saved.getId(),
                "First-run setup created the owner account " + saved.getUsername() + "; setup is now locked");
        return saved.getUsername();
    }
}
