package com.tracex;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tracex.model.AuditLog;
import com.tracex.model.Batch;
import com.tracex.model.Notification;
import com.tracex.model.Recall;
import com.tracex.model.Role;
import com.tracex.model.User;
import com.tracex.repository.BatchRepository;
import com.tracex.repository.UserRepository;
import com.tracex.security.JwtService;
import com.tracex.security.RateLimiter;
import com.tracex.service.TraceTokenService;
import com.tracex.service.ai.GeminiProvider;
import com.tracex.service.ai.NvidiaProvider;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Recall centre (pick-list #7): a recall covers the lot, holds its batches, lists every buyer to contact,
 * shows a warning on the QR page, and the AI notice falls back to a template whenever the model fails.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class RecallCentreTests {

    private static final String SKU = "RCL-SKU";
    private static final String LOT = "RCL-LOT-1";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private MongoTemplate mongoTemplate;
    @Autowired private UserRepository userRepository;
    @Autowired private BatchRepository batchRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private RateLimiter rateLimiter;
    @Autowired private TraceTokenService traceTokenService;

    @MockBean private GeminiProvider gemini;
    @MockBean private NvidiaProvider nvidia;

    private final List<String> userIds = new ArrayList<>();
    private User manager;
    private User inspector;
    private User dispatcher;
    private User factory;
    private Batch active;
    private Batch dispatched;
    private Batch archived;
    private Batch otherLot;

    @BeforeEach
    void setUp() {
        rateLimiter.resetAll();
        when(gemini.name()).thenReturn("gemini");
        when(nvidia.name()).thenReturn("nvidia");
        when(gemini.isConfigured()).thenReturn(true);
        when(nvidia.isConfigured()).thenReturn(false);

        manager = user("rcl_manager", Role.MANAGER);
        inspector = user("rcl_inspector", Role.QUALITY_INSPECTOR);
        dispatcher = user("rcl_dispatcher", Role.DISPATCH_COORDINATOR);
        factory = user("rcl_factory", Role.FACTORY_MANAGER);

        active = batch("TX-RCL-ACTIVE", LOT, "ACTIVE", false);
        Batch.DispatchHistoryEntry partial = new Batch.DispatchHistoryEntry("rcl_dispatcher", Instant.now(), "Corner Mart",
                LocalDate.now().minusDays(1), null, false);
        partial.setQuantity(10);
        active.getDispatchHistory().add(partial);
        active.setQuantityDispatched(10);
        active = batchRepository.save(active);

        dispatched = batch("TX-RCL-SHIPPED", " rcl-lot-1 ", "DISPATCHED", false);
        dispatched.setDispatchDate(LocalDate.now().minusDays(3));
        dispatched.setBuyerName("Shree Stores");
        dispatched = batchRepository.save(dispatched);

        archived = batch("TX-RCL-ARCHIVED", LOT, "ACTIVE", true);
        otherLot = batch("TX-RCL-OTHER", "RCL-LOT-2", "ACTIVE", false);
    }

    @AfterEach
    void tearDown() {
        mongoTemplate.remove(Query.query(Criteria.where("sku").is(SKU)), Batch.class);
        List<String> recallIds = mongoTemplate.find(Query.query(Criteria.where("sku").is(SKU)), Recall.class).stream()
                .map(Recall::getId).toList();
        mongoTemplate.remove(Query.query(Criteria.where("targetId").in(recallIds)), AuditLog.class);
        mongoTemplate.remove(Query.query(Criteria.where("refId").in(recallIds)), Notification.class);
        mongoTemplate.remove(Query.query(Criteria.where("sku").is(SKU)), Recall.class);
        userRepository.deleteAllById(userIds);
        rateLimiter.resetAll();
    }

    private User user(String username, Role role) {
        User u = userRepository.findByUsername(username).orElseGet(() -> {
            User n = new User(username, passwordEncoder.encode("TestPass123456!"), username, username + "@example.com", role, false);
            n.setEmailVerified(true);
            return userRepository.save(n);
        });
        userIds.add(u.getId());
        return u;
    }

    private Batch batch(String code, String lot, String state, boolean deleted) {
        Batch b = new Batch();
        b.setBatchCode(code);
        b.setSku(SKU);
        b.setProductName("Recall Turmeric Powder");
        b.setSourceLotCode(lot);
        b.setFarmerName("SecretFarmerRecall");
        b.setVillage("Rampur");
        b.setQuantityProduced(100);
        b.setUnit("Kg");
        b.setYieldPercent(90);
        b.setDataSource("predicted");
        b.setPackDate(LocalDate.now().minusDays(5));
        b.setExpiryDate(LocalDate.now().plusDays(60));
        b.setLifecycleState(state);
        b.setDeleted(deleted);
        b.setTraceToken(traceTokenService.generateToken());
        return batchRepository.save(b);
    }

    private String bearer(User u) {
        return "Bearer " + jwtService.generateToken(u.getId(), u.getTokenVersion());
    }

    private Map<String, Object> reason(String scope) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("batchId", active.getId());
        body.put("scope", scope);
        body.put("reasonCategory", "FOREIGN_OBJECT");
        body.put("reasonDetail", "Two shoppers found small stones in packs from this lot.");
        return body;
    }

    private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req, User u, Object body)
            throws Exception {
        req.header("Authorization", bearer(u)).contentType(MediaType.APPLICATION_JSON);
        if (body != null) req.content(objectMapper.writeValueAsString(body));
        return mockMvc.perform(req);
    }

    private JsonNode data(ResultActions actions) throws Exception {
        return objectMapper.readTree(actions.andReturn().getResponse().getContentAsString()).path("data");
    }

    private JsonNode startRecall(String scope) throws Exception {
        Map<String, Object> body = reason(scope);
        body.put("buyerNotice", "We are recalling Recall Turmeric Powder from lot RCL-LOT-1. Please stop selling it now.");
        body.put("shopperMessage", "This product has been recalled. Do not eat it.");
        body.put("noticeDraftedBy", "gemini");
        return data(send(post("/api/v1/recalls"), inspector, body).andExpect(status().isCreated()));
    }

    @Test
    @DisplayName("Preview: covers the active lot, lists every shipment, and the AI draft never sees buyer or farmer names")
    void previewCoversLotWithAiDraft() throws Exception {
        when(gemini.complete(anyString())).thenReturn("""
                {"buyerNotice": "We are recalling Recall Turmeric Powder batches TX-RCL-ACTIVE and TX-RCL-SHIPPED \u2014 small stones were found. Stop selling them now and keep the stock apart.",
                 "shopperMessage": "This product is recalled. Do not eat it; return it to the shop."}
                """);
        Map<String, Object> body = reason("LOT");
        JsonNode p = data(send(post("/api/v1/recalls/preview"), inspector, body).andExpect(status().isOk()));

        assertThat(p.path("scope").asText()).isEqualTo("LOT");
        List<String> codes = new ArrayList<>();
        p.path("batches").forEach(b -> codes.add(b.path("batchCode").asText()));
        assertThat(codes).containsExactlyInAnyOrder("TX-RCL-ACTIVE", "TX-RCL-SHIPPED");
        List<String> buyers = new ArrayList<>();
        p.path("shipments").forEach(s -> buyers.add(s.path("buyerName").asText()));
        assertThat(buyers).containsExactlyInAnyOrder("Corner Mart", "Shree Stores");
        assertThat(p.path("totalProduced").asInt()).isEqualTo(200);
        assertThat(p.path("totalDispatched").asInt()).isEqualTo(110); // 10 partial + a legacy whole batch
        assertThat(p.path("noticeDraftedBy").asText()).isEqualTo("gemini");
        assertThat(p.path("buyerNotice").asText()).doesNotContain("\u2014").contains("TX-RCL-ACTIVE");
        assertThat(p.path("aiNote").isNull()).isTrue();

        ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
        verify(gemini).complete(prompt.capture());
        assertThat(prompt.getValue()).contains("TX-RCL-SHIPPED").doesNotContain("Corner Mart", "Shree Stores", "SecretFarmerRecall");

        // Nothing is saved by a preview
        assertThat(mongoTemplate.count(Query.query(Criteria.where("sku").is(SKU)), Recall.class)).isZero();
        assertThat(batchRepository.findById(active.getId()).orElseThrow().getRecallHold()).isNull();
    }

    @Test
    @DisplayName("Preview: a failing model or ai=false gives the template notice, never an error")
    void previewFallsBackToTemplate() throws Exception {
        when(gemini.complete(anyString())).thenThrow(new RuntimeException("model down"));
        JsonNode p = data(send(post("/api/v1/recalls/preview"), manager, reason("LOT")).andExpect(status().isOk()));
        assertThat(p.path("noticeDraftedBy").asText()).isEqualTo("template");
        assertThat(p.path("aiNote").asText()).contains("standard notice");
        assertThat(p.path("buyerNotice").asText()).contains("TX-RCL-ACTIVE", "TX-RCL-SHIPPED", "Something in the product");

        Map<String, Object> noAi = reason("BATCH");
        noAi.put("ai", false);
        JsonNode q = data(send(post("/api/v1/recalls/preview"), manager, noAi).andExpect(status().isOk()));
        assertThat(q.path("scope").asText()).isEqualTo("BATCH");
        assertThat(q.path("batches")).hasSize(1);
        assertThat(q.path("aiNote").isNull()).isTrue();
        verify(gemini, times(1)).complete(anyString());
    }

    @Test
    @DisplayName("Start: holds the lot, blocks dispatch, leaves the FEFO queue, warns on the QR page; a second recall is refused")
    void startHoldsBatches() throws Exception {
        JsonNode r = startRecall("LOT");
        String recallId = r.path("id").asText();
        assertThat(r.path("recallCode").asText()).matches("RC-\\d{4}-\\d{2}-\\d{3,}");
        assertThat(r.path("status").asText()).isEqualTo("OPEN");
        assertThat(r.path("shipments")).hasSize(2);
        assertThat(r.path("contactedCount").asInt()).isZero();

        assertThat(batchRepository.findById(active.getId()).orElseThrow().getRecallHold().getRecallId()).isEqualTo(recallId);
        assertThat(batchRepository.findById(dispatched.getId()).orElseThrow().getRecallHold()).isNotNull();
        assertThat(batchRepository.findById(archived.getId()).orElseThrow().getRecallHold()).isNull();
        assertThat(batchRepository.findById(otherLot.getId()).orElseThrow().getRecallHold()).isNull();

        send(patch("/api/v1/batches/" + active.getId() + "/dispatch"), dispatcher, Map.of("buyerName", "New Buyer"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RECALL_HOLD"));

        JsonNode fefo = data(send(get("/api/v1/dispatch/fefo?sku=" + SKU), dispatcher, null).andExpect(status().isOk()));
        List<String> queued = new ArrayList<>();
        fefo.path("queue").forEach(b -> queued.add(b.path("batchCode").asText()));
        assertThat(queued).contains("TX-RCL-OTHER").doesNotContain("TX-RCL-ACTIVE");
        assertThat(fefo.path("onRecall").get(0).path("batchCode").asText()).isEqualTo("TX-RCL-ACTIVE");

        JsonNode trace = objectMapper.readTree(mockMvc.perform(get("/api/v1/qr/trace/t/" + dispatched.getTraceToken()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");
        assertThat(trace.path("recall").path("message").asText()).isEqualTo("This product has been recalled. Do not eat it.");
        assertThat(trace.path("recall").path("recallCode").asText()).isEqualTo(r.path("recallCode").asText());

        assertThat(mongoTemplate.count(Query.query(Criteria.where("targetId").is(recallId).and("action").is("RECALL_STARTED")),
                AuditLog.class)).isEqualTo(1);
        assertThat(mongoTemplate.count(Query.query(Criteria.where("refId").is(recallId).and("type").is("recall")),
                Notification.class)).isEqualTo(1);

        Map<String, Object> again = reason("BATCH");
        again.put("buyerNotice", "We are recalling Recall Turmeric Powder again for a second reason.");
        again.put("shopperMessage", "This product has been recalled.");
        send(post("/api/v1/recalls"), manager, again).andExpect(status().isConflict());
    }

    @Test
    @DisplayName("Work the recall: coordinators mark buyers contacted, only managers close, closing lifts the holds")
    void contactAndClose() throws Exception {
        JsonNode r = startRecall("LOT");
        String id = r.path("id").asText();
        String shipmentId = r.path("shipments").get(0).path("id").asText();

        JsonNode marked = data(send(patch("/api/v1/recalls/" + id + "/shipments/" + shipmentId), dispatcher, Map.of("contacted", true))
                .andExpect(status().isOk()));
        assertThat(marked.path("contactedCount").asInt()).isEqualTo(1);
        assertThat(marked.path("shipments").get(0).path("contactedBy").asText()).isEqualTo("rcl_dispatcher");
        send(patch("/api/v1/recalls/" + id + "/shipments/no-such-shipment"), dispatcher, Map.of("contacted", true))
                .andExpect(status().isNotFound());

        send(patch("/api/v1/recalls/" + id + "/close"), dispatcher, Map.of("note", "done")).andExpect(status().isForbidden());
        send(patch("/api/v1/recalls/" + id + "/close"), inspector, Map.of("note", "done")).andExpect(status().isForbidden());
        JsonNode closed = data(send(patch("/api/v1/recalls/" + id + "/close"), manager, Map.of("note", "Stock returned and destroyed"))
                .andExpect(status().isOk()));
        assertThat(closed.path("status").asText()).isEqualTo("CLOSED");
        assertThat(closed.path("closeNote").asText()).isEqualTo("Stock returned and destroyed");
        assertThat(batchRepository.findById(active.getId()).orElseThrow().getRecallHold()).isNull();
        assertThat(batchRepository.findById(dispatched.getId()).orElseThrow().getRecallHold()).isNull();

        send(patch("/api/v1/recalls/" + id + "/close"), manager, null).andExpect(status().isConflict());
        send(patch("/api/v1/recalls/" + id + "/shipments/" + shipmentId), dispatcher, Map.of("contacted", false))
                .andExpect(status().isConflict());

        JsonNode open = data(send(get("/api/v1/recalls?status=OPEN"), factory, null).andExpect(status().isOk()));
        open.forEach(x -> assertThat(x.path("id").asText()).isNotEqualTo(id));
        JsonNode closedList = data(send(get("/api/v1/recalls?status=CLOSED"), factory, null).andExpect(status().isOk()));
        assertThat(closedList.findValuesAsText("id")).contains(id);
        send(get("/api/v1/recalls?status=MAYBE"), factory, null).andExpect(status().isUnprocessableEntity());
    }

    @Test
    @DisplayName("Validation and roles: reason and notices are required, factory managers cannot start a recall")
    void validationAndRoles() throws Exception {
        Map<String, Object> body = reason("LOT");
        body.put("reasonDetail", "short");
        body.put("buyerNotice", "");
        body.put("shopperMessage", "");
        JsonNode err = objectMapper.readTree(send(post("/api/v1/recalls"), inspector, body)
                .andExpect(status().isUnprocessableEntity()).andReturn().getResponse().getContentAsString());
        assertThat(err.path("fieldErrors").findValuesAsText("field")).contains("reasonDetail", "buyerNotice", "shopperMessage");

        send(post("/api/v1/recalls/preview"), factory, reason("LOT")).andExpect(status().isForbidden());
        Map<String, Object> archivedStart = reason("LOT");
        archivedStart.put("batchId", archived.getId());
        send(post("/api/v1/recalls/preview"), manager, archivedStart).andExpect(status().isNotFound());

        // A batch-only recall leaves the rest of the lot free
        startRecall("BATCH");
        assertThat(batchRepository.findById(active.getId()).orElseThrow().getRecallHold()).isNotNull();
        assertThat(batchRepository.findById(dispatched.getId()).orElseThrow().getRecallHold()).isNull();
    }
}
