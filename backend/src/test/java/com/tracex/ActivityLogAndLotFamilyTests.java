package com.tracex;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tracex.model.AuditLog;
import com.tracex.model.Batch;
import com.tracex.model.Role;
import com.tracex.model.User;
import com.tracex.repository.BatchRepository;
import com.tracex.repository.UserRepository;
import com.tracex.security.JwtService;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Activity log page (pick-list #31) and lot family view (pick-list #22). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class ActivityLogAndLotFamilyTests {

    private static final String SKU = "ALF-SKU";
    private static final String TARGET_PREFIX = "alf-target-";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private MongoTemplate mongoTemplate;
    @Autowired private BatchRepository batchRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private JwtService jwtService;
    @Autowired private PasswordEncoder passwordEncoder;

    private String adminToken;
    private String managerToken;
    private String dispatcherToken;

    @BeforeEach
    void setUp() {
        adminToken = token(user("alf_admin", Role.ADMIN));
        managerToken = token(user("alf_manager", Role.MANAGER));
        dispatcherToken = token(user("alf_dispatcher", Role.DISPATCH_COORDINATOR));
    }

    @AfterEach
    void tearDown() {
        mongoTemplate.remove(Query.query(Criteria.where("sku").is(SKU)), Batch.class);
        mongoTemplate.remove(Query.query(Criteria.where("targetId").regex("^" + TARGET_PREFIX)), AuditLog.class);
    }

    private User user(String username, Role role) {
        return userRepository.findByUsername(username).orElseGet(() -> {
            User n = new User(username, passwordEncoder.encode("TestPass123456!"), username + " Name",
                    username + "@tracex.demo", role, false);
            n.setActive(true);
            return userRepository.save(n);
        });
    }

    private String token(User u) {
        return jwtService.generateToken(u.getId(), u.getTokenVersion());
    }

    private AuditLog log(String action, String actor, String targetId, Instant at) {
        AuditLog a = new AuditLog();
        a.setAction(action);
        a.setActorId("x");
        a.setActorUsername(actor);
        a.setTargetType("BATCH");
        a.setTargetId(targetId);
        a.setSummary(action + " for " + targetId);
        a.setCreatedAt(at);
        // A preset id makes Spring Data treat the log as existing, so auditing keeps the chosen createdAt.
        a.setId(new org.bson.types.ObjectId().toHexString());
        return mongoTemplate.save(a);
    }

    private JsonNode data(String url, String token) throws Exception {
        String body = mockMvc.perform(get(url).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(body).path("data");
    }

    // ---------------------------------------------------------------- activity log

    @Test
    @DisplayName("Activity log: newest first, filtered by action, person, record and dates")
    void activityLogFilters() throws Exception {
        String target = TARGET_PREFIX + UUID.randomUUID();
        log("ALF_CREATED", "alf_maker", target, Instant.parse("2026-03-01T05:00:00Z"));
        log("ALF_UPDATED", "alf_editor", target, Instant.parse("2026-03-05T05:00:00Z"));
        log("ALF_UPDATED", "alf_maker", target, Instant.parse("2026-03-09T05:00:00Z"));

        JsonNode all = data("/api/v1/audit-logs?targetId=" + target, adminToken);
        assertThat(all.path("total").asLong()).isEqualTo(3);
        assertThat(all.path("data").get(0).path("createdAt").asText()).startsWith("2026-03-09");
        assertThat(all.path("data").get(2).path("action").asText()).isEqualTo("ALF_CREATED");
        List<String> actions = new ArrayList<>();
        all.path("actions").forEach(n -> actions.add(n.asText()));
        assertThat(actions).contains("ALF_CREATED", "ALF_UPDATED");

        assertThat(data("/api/v1/audit-logs?targetId=" + target + "&action=alf_updated", adminToken).path("total").asLong())
                .isEqualTo(2);
        assertThat(data("/api/v1/audit-logs?targetId=" + target + "&actor=EDITOR", adminToken).path("total").asLong())
                .isEqualTo(1);
        // Inclusive business dates (Asia/Kolkata): 1 Mar to 5 Mar keeps the first two
        assertThat(data("/api/v1/audit-logs?targetId=" + target + "&from=2026-03-01&to=2026-03-05", adminToken)
                .path("total").asLong()).isEqualTo(2);

        JsonNode paged = data("/api/v1/audit-logs?targetId=" + target + "&page=2&limit=2", adminToken);
        assertThat(paged.path("count").asInt()).isEqualTo(1);
        assertThat(paged.path("page").asInt()).isEqualTo(2);
    }

    @Test
    @DisplayName("Activity log: administrators only; bad paging and reversed dates are refused")
    void activityLogAccessAndValidation() throws Exception {
        mockMvc.perform(get("/api/v1/audit-logs").header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/audit-logs")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/audit-logs?limit=500").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(get("/api/v1/audit-logs?from=2026-03-10&to=2026-03-01").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    // ---------------------------------------------------------------- lot family

    private Batch batch(String lot, boolean deleted) {
        Batch b = new Batch();
        b.setBatchCode("TX-ALF-" + UUID.randomUUID().toString().substring(0, 6));
        b.setSku(SKU);
        b.setProductName("Lot Jam");
        b.setSourceLotCode(lot);
        b.setFarmerName("Farmer");
        b.setVillage("Munsiyari");
        b.setQuantityProduced(100);
        b.setUnit("Units");
        b.setPackDate(LocalDate.now().minusDays(3));
        b.setExpiryDate(LocalDate.now().plusDays(90));
        b.setLifecycleState("ACTIVE");
        b.setDeleted(deleted);
        return batchRepository.save(b);
    }

    private void ship(Batch b, String buyer, int quantity, LocalDate date) {
        Batch.DispatchHistoryEntry e = new Batch.DispatchHistoryEntry();
        e.setBuyerName(buyer);
        e.setQuantity(quantity);
        e.setDispatchDate(date);
        e.setDispatchedAt(Instant.now());
        e.setDispatchedBy("alf_dispatcher");
        List<Batch.DispatchHistoryEntry> history = b.getDispatchHistory() == null ? new ArrayList<>() : new ArrayList<>(b.getDispatchHistory());
        history.add(e);
        b.setDispatchHistory(history);
        b.setQuantityDispatched(b.getQuantityDispatched() + quantity);
        batchRepository.save(b);
    }

    @Test
    @DisplayName("Lot family: batches from the same lot (any case) and every shipment, newest first")
    void lotFamilyListsBatchesAndShipments() throws Exception {
        Batch first = batch("ALF-LOT-7", false);
        Batch second = batch("  alf-lot-7 ", false);
        batch("ALF-LOT-8", false);
        batch("ALF-LOT-7", true); // archived: left out
        ship(first, "Dehradun Organics", 40, LocalDate.now().minusDays(2));
        ship(second, "Haldwani Mart", 25, LocalDate.now().minusDays(1));

        JsonNode family = data("/api/v1/batches/" + first.getId() + "/lot", dispatcherToken);
        assertThat(family.path("sourceLotCode").asText()).isEqualTo("ALF-LOT-7");
        assertThat(family.path("village").asText()).isEqualTo("Munsiyari");
        assertThat(family.path("batches").size()).isEqualTo(2);
        assertThat(family.path("totalProduced").asInt()).isEqualTo(200);
        assertThat(family.path("totalDispatched").asInt()).isEqualTo(65);
        assertThat(family.path("shipments").size()).isEqualTo(2);
        assertThat(family.path("shipments").get(0).path("buyerName").asText()).isEqualTo("Haldwani Mart");
        assertThat(family.path("shipments").get(0).path("batchCode").asText()).isEqualTo(second.getBatchCode());
        assertThat(family.path("shipments").get(1).path("quantity").asInt()).isEqualTo(40);
    }

    @Test
    @DisplayName("Lot family: a batch shipped before shipment history counts as one whole shipment")
    void lotFamilyLegacyDispatch() throws Exception {
        Batch legacy = batch("ALF-LOT-9", false);
        legacy.setLifecycleState("DISPATCHED");
        legacy.setDispatchDate(LocalDate.now().minusDays(5));
        legacy.setBuyerName("Old Buyer");
        batchRepository.save(legacy);

        JsonNode family = data("/api/v1/batches/" + legacy.getId() + "/lot", managerToken);
        assertThat(family.path("shipments").size()).isEqualTo(1);
        assertThat(family.path("shipments").get(0).path("quantity").asInt()).isEqualTo(100);
        assertThat(family.path("shipments").get(0).path("buyerName").asText()).isEqualTo("Old Buyer");
    }

    @Test
    @DisplayName("Lot family: an archived batch is 404 for staff and visible to administrators")
    void lotFamilyArchivedStart() throws Exception {
        Batch archived = batch("ALF-LOT-10", true);
        batch("ALF-LOT-10", false);

        mockMvc.perform(get("/api/v1/batches/" + archived.getId() + "/lot").header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isNotFound());
        JsonNode family = data("/api/v1/batches/" + archived.getId() + "/lot", adminToken);
        assertThat(family.path("batches").size()).isEqualTo(2);
        mockMvc.perform(get("/api/v1/batches/000000000000000000000000/lot").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Lot family: a batch without a lot code is a family of one")
    void lotFamilyWithoutLotCode() throws Exception {
        Batch alone = batch("", false);
        JsonNode family = data("/api/v1/batches/" + alone.getId() + "/lot", managerToken);
        assertThat(family.path("batches").size()).isEqualTo(1);
        assertThat(family.path("shipments").size()).isZero();
        assertThat(Map.of("lot", family.path("sourceLotCode").asText())).containsEntry("lot", "");
    }
}
