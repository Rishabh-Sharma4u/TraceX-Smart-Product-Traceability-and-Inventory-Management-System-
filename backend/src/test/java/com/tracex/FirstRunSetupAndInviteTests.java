package com.tracex;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tracex.dto.InviteMemberDto;
import com.tracex.model.AccessRequest;
import com.tracex.model.AccessRequestStatus;
import com.tracex.model.Role;
import com.tracex.model.User;
import com.tracex.repository.AccessRequestRepository;
import com.tracex.repository.UserRepository;
import com.tracex.security.JwtService;
import com.tracex.security.RateLimiter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Pick-list #5: one-time owner setup for a fresh install, and administrators inviting people directly. */
@SpringBootTest(properties = "tracex.setup.code=test-setup-code-123")
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class FirstRunSetupAndInviteTests {

    private static final String OWNER = "fr_owner";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private MongoTemplate mongoTemplate;
    @Autowired private UserRepository userRepository;
    @Autowired private AccessRequestRepository accessRequestRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private RateLimiter rateLimiter;

    /** Super-admins that other tests created, switched off while setup is tested and switched back after. */
    private List<String> pausedOwnerIds = List.of();

    @BeforeEach
    void setUp() {
        rateLimiter.resetAll();
    }

    @AfterEach
    void tearDown() {
        rateLimiter.resetAll();
        resumeOwners();
        mongoTemplate.remove(new Query(), "setup_lock");
        userRepository.findByUsername(OWNER).ifPresent(userRepository::delete);
        accessRequestRepository.findAll().stream()
                .filter(r -> r.getEmail() != null && r.getEmail().endsWith("@invite.test"))
                .forEach(accessRequestRepository::delete);
        userRepository.findAll().stream()
                .filter(u -> u.getEmail() != null && u.getEmail().endsWith("@invite.test"))
                .forEach(userRepository::delete);
    }

    /** Makes the database look like a fresh install: no active owner and no setup lock. */
    private void freshInstall() {
        mongoTemplate.remove(new Query(), "setup_lock");
        pausedOwnerIds = userRepository.findAll().stream()
                .filter(u -> u.isSuperAdmin() && u.isActive() && !u.isDeleted())
                .map(User::getId)
                .toList();
        if (!pausedOwnerIds.isEmpty()) {
            mongoTemplate.updateMulti(Query.query(Criteria.where("_id").in(pausedOwnerIds)), new Update().set("isActive", false), User.class);
        }
    }

    private void resumeOwners() {
        if (!pausedOwnerIds.isEmpty()) {
            mongoTemplate.updateMulti(Query.query(Criteria.where("_id").in(pausedOwnerIds)), new Update().set("isActive", true), User.class);
            pausedOwnerIds = List.of();
        }
    }

    private String setupBody(String code, String password) throws Exception {
        Map<String, Object> m = new HashMap<>();
        m.put("setupCode", code);
        m.put("name", "Owner Person");
        m.put("username", OWNER);
        m.put("email", "owner@invite.test");
        m.put("password", password);
        return objectMapper.writeValueAsString(m);
    }

    @Test
    @DisplayName("Setup is open on a fresh install, creates the owner with the right code, then locks")
    void setupCreatesOwnerThenLocks() throws Exception {
        freshInstall();
        mockMvc.perform(get("/api/v1/setup/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.setupRequired").value(true))
                .andExpect(jsonPath("$.data.setupEnabled").value(true));

        mockMvc.perform(post("/api/v1/setup").contentType(MediaType.APPLICATION_JSON)
                        .content(setupBody("test-setup-code-123", "OwnerPass-2026!")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.username").value(OWNER));

        User owner = userRepository.findByUsername(OWNER).orElseThrow();
        assertThat(owner.isSuperAdmin()).isTrue();
        assertThat(owner.getRole()).isEqualTo(Role.ADMIN);
        assertThat(owner.isActive()).isTrue();
        assertThat(passwordEncoder.matches("OwnerPass-2026!", owner.getPasswordHash())).isTrue();

        mockMvc.perform(get("/api/v1/setup/status"))
                .andExpect(jsonPath("$.data.setupRequired").value(false));

        // Even with the owner gone, the lock keeps setup closed
        userRepository.delete(owner);
        mockMvc.perform(post("/api/v1/setup").contentType(MediaType.APPLICATION_JSON)
                        .content(setupBody("test-setup-code-123", "OwnerPass-2026!")))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("A wrong setup code or a short password creates nothing")
    void wrongCodeOrWeakPasswordIsRejected() throws Exception {
        freshInstall();
        mockMvc.perform(post("/api/v1/setup").contentType(MediaType.APPLICATION_JSON)
                        .content(setupBody("wrong-code", "OwnerPass-2026!")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("setupCode"));
        mockMvc.perform(post("/api/v1/setup").contentType(MediaType.APPLICATION_JSON)
                        .content(setupBody("test-setup-code-123", "short")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("password"));
        assertThat(userRepository.findByUsername(OWNER)).isEmpty();
        assertThat(mongoTemplate.getCollection("setup_lock").countDocuments()).isZero();
    }

    @Test
    @DisplayName("Setup stays closed while an owner exists")
    void setupClosedWhenOwnerExists() throws Exception {
        User existing = userRepository.findByUsername("fr_existing_owner").orElseGet(() -> {
            User u = new User("fr_existing_owner", passwordEncoder.encode("TestPass123456!"), "Existing Owner",
                    "existing-owner@invite.test", Role.ADMIN, true);
            u.setActive(true);
            return userRepository.save(u);
        });
        mongoTemplate.remove(new Query(), "setup_lock");
        mockMvc.perform(get("/api/v1/setup/status")).andExpect(jsonPath("$.data.setupRequired").value(false));
        mockMvc.perform(post("/api/v1/setup").contentType(MediaType.APPLICATION_JSON)
                        .content(setupBody("test-setup-code-123", "OwnerPass-2026!")))
                .andExpect(status().isConflict());
        userRepository.delete(existing);
    }

    private String adminToken() {
        User admin = userRepository.findByUsername("fr_admin").orElseGet(() -> {
            User u = new User("fr_admin", passwordEncoder.encode("TestPass123456!"), "Invite Admin",
                    "fr_admin@tracex.demo", Role.ADMIN, false);
            u.setActive(true);
            return userRepository.save(u);
        });
        return jwtService.generateToken(admin.getId(), admin.getTokenVersion());
    }

    @Test
    @DisplayName("An admin invites someone: an approved, invited request with a live invitation link")
    void adminInvitesMember() throws Exception {
        String token = adminToken();
        mockMvc.perform(post("/api/v1/auth/requests/invite")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InviteMemberDto("Asha Rawat", "Asha@Invite.test", "quality-inspector"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("approved"))
                .andExpect(jsonPath("$.data.invited").value(true))
                .andExpect(jsonPath("$.data.email").value("asha@invite.test"));

        AccessRequest saved = accessRequestRepository.findAll().stream()
                .filter(r -> "asha@invite.test".equals(r.getEmail())).findFirst().orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(AccessRequestStatus.APPROVED);
        assertThat(saved.getInviteToken()).isNotBlank();
        assertThat(saved.getInviteExpiry()).isNotNull();
        assertThat(saved.getRole()).isEqualTo(Role.QUALITY_INSPECTOR);

        // Same email again is refused
        mockMvc.perform(post("/api/v1/auth/requests/invite")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InviteMemberDto("Asha Rawat", "asha@invite.test", "manager"))))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("Invites need a name, a real email and a role other than super-admin")
    void invalidInvitesAreRejected() throws Exception {
        String token = adminToken();
        mockMvc.perform(post("/api/v1/auth/requests/invite")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InviteMemberDto("Raj", "raj@invite.test", "super-admin"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("role"));
        mockMvc.perform(post("/api/v1/auth/requests/invite")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InviteMemberDto("R", "not-an-email", "manager"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors.length()").value(2));
        assertThat(accessRequestRepository.findAll().stream().anyMatch(r -> "raj@invite.test".equals(r.getEmail()))).isFalse();
    }

    @Test
    @DisplayName("Only a super-admin may invite someone as an Administrator")
    void plainAdminCannotInviteAdmin() throws Exception {
        mockMvc.perform(post("/api/v1/auth/requests/invite")
                        .header("Authorization", "Bearer " + adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InviteMemberDto("Neha Bisht", "neha@invite.test", "admin"))))
                .andExpect(status().isForbidden());
        assertThat(accessRequestRepository.findAll().stream().anyMatch(r -> "neha@invite.test".equals(r.getEmail()))).isFalse();
    }
}
