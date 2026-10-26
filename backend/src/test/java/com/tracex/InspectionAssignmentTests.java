package com.tracex;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tracex.dto.InspectorAssignmentDtos.AssignInspectorDto;
import com.tracex.model.Batch;
import com.tracex.model.Inspection;
import com.tracex.model.Notification;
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
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Inspection assignments (pick-list #6): a manager gives a batch to one inspector; nobody else may inspect it. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class InspectionAssignmentTests {

    private static final String SKU = "IAT-SKU";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private MongoTemplate mongoTemplate;
    @Autowired private BatchRepository batchRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private JwtService jwtService;
    @Autowired private PasswordEncoder passwordEncoder;

    private User asha;
    private User ravi;
    private String managerToken;
    private String ashaToken;
    private String raviToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        asha = user("iat_asha", Role.QUALITY_INSPECTOR);
        ravi = user("iat_ravi", Role.QUALITY_INSPECTOR);
        managerToken = token(user("iat_manager", Role.MANAGER));
        ashaToken = token(asha);
        raviToken = token(ravi);
        adminToken = token(user("iat_admin", Role.ADMIN));
    }

    @AfterEach
    void tearDown() {
        mongoTemplate.remove(Query.query(Criteria.where("sku").is(SKU)), Batch.class);
        mongoTemplate.remove(Query.query(Criteria.where("sku").is(SKU)), Inspection.class);
        mongoTemplate.remove(Query.query(Criteria.where("type").is("inspection_assigned")), Notification.class);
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

    private Batch saveBatch() {
        Batch b = new Batch();
        b.setBatchCode("TX-IAT-" + UUID.randomUUID().toString().substring(0, 6));
        b.setSku(SKU);
        b.setProductName("Assignment Jam");
        b.setSourceLotCode("IAT-LOT");
        b.setFarmerName("Farmer");
        b.setVillage("Village");
        b.setQuantityProduced(50);
        b.setUnit("Units");
        b.setPackDate(LocalDate.now().minusDays(2));
        b.setExpiryDate(LocalDate.now().plusDays(60));
        b.setLifecycleState("ACTIVE");
        return batchRepository.save(b);
    }

    private ResultActions assign(String token, String batchId, String inspectorId) throws Exception {
        return mockMvc.perform(patch("/api/v1/batches/" + batchId + "/inspector")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AssignInspectorDto(inspectorId))));
    }

    private ResultActions inspect(String token, String batchId) throws Exception {
        return mockMvc.perform(post("/api/v1/inspections")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("batchId", batchId, "status", "PASSED", "rating", 5))));
    }

    @Test
    @DisplayName("A manager assigns a batch; only that inspector (or an admin) can then inspect it")
    void onlyAssignedInspectorMayInspect() throws Exception {
        Batch b = saveBatch();

        assign(managerToken, b.getId(), asha.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.inspectorAssignment.userId").value(asha.getId()))
                .andExpect(jsonPath("$.data.inspectorAssignment.username").value("iat_asha"))
                .andExpect(jsonPath("$.data.inspectorAssignment.assignedBy").value("iat_manager"));

        // Asha hears about it, personally
        long notes = mongoTemplate.count(Query.query(Criteria.where("type").is("inspection_assigned")
                .and("recipientUserId").is(asha.getId()).and("refId").is(b.getId())), Notification.class);
        assertThat(notes).isEqualTo(1);

        inspect(raviToken, b.getId())
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("RBAC_INSUFFICIENT"));
        inspect(ashaToken, b.getId()).andExpect(status().isCreated());
        inspect(adminToken, b.getId()).andExpect(status().isCreated());
    }

    @Test
    @DisplayName("Unassigned batches stay open to every inspector, and clearing an assignment reopens a batch")
    void unassignedBatchesStayOpen() throws Exception {
        Batch open = saveBatch();
        inspect(raviToken, open.getId()).andExpect(status().isCreated());

        Batch b = saveBatch();
        assign(managerToken, b.getId(), asha.getId()).andExpect(status().isOk());
        assign(managerToken, b.getId(), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.inspectorAssignment").doesNotExist());
        inspect(raviToken, b.getId()).andExpect(status().isCreated());
    }

    @Test
    @DisplayName("assignedTo=me lists only the inspector's own batches")
    void assignedToMeFilter() throws Exception {
        Batch mine = saveBatch();
        Batch theirs = saveBatch();
        saveBatch();
        assign(managerToken, mine.getId(), asha.getId()).andExpect(status().isOk());
        assign(managerToken, theirs.getId(), ravi.getId()).andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/batches").param("assignedTo", "me").param("sku", SKU)
                        .header("Authorization", "Bearer " + ashaToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.data[0].id").value(mine.getId()));

        mockMvc.perform(get("/api/v1/batches").param("assignedTo", "someone")
                        .header("Authorization", "Bearer " + ashaToken))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    @DisplayName("Only active quality inspectors can be picked, and dispatched batches cannot be assigned")
    void invalidAssignmentsAreRefused() throws Exception {
        Batch b = saveBatch();
        User manager = userRepository.findByUsername("iat_manager").orElseThrow();
        assign(managerToken, b.getId(), manager.getId())
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("inspectorId"));

        mockMvc.perform(get("/api/v1/batches/inspectors").header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.username == 'iat_asha')]").exists())
                .andExpect(jsonPath("$.data[?(@.username == 'iat_manager')]").doesNotExist());

        b.setLifecycleState("DISPATCHED");
        batchRepository.save(b);
        assign(managerToken, b.getId(), asha.getId()).andExpect(status().isConflict());

        // Inspectors cannot hand batches to themselves
        Batch other = saveBatch();
        assign(ashaToken, other.getId(), asha.getId()).andExpect(status().isForbidden());
    }
}
