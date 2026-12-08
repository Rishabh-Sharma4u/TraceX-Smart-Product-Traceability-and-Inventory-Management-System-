package com.tracex.service;

import com.mongodb.client.result.UpdateResult;
import com.tracex.dto.FieldErrorDto;
import com.tracex.dto.LotFamilyDto;
import com.tracex.dto.RecallDtos.RecallCloseRequest;
import com.tracex.dto.RecallDtos.RecallCreateRequest;
import com.tracex.dto.RecallDtos.RecallDto;
import com.tracex.dto.RecallDtos.RecallPreviewDto;
import com.tracex.dto.RecallDtos.RecallPreviewRequest;
import com.tracex.dto.RecallDtos.RecallSummaryDto;
import com.tracex.exception.ApiException;
import com.tracex.exception.ErrorCode;
import com.tracex.exception.ResourceNotFoundException;
import com.tracex.exception.ValidationException;
import com.tracex.model.Batch;
import com.tracex.model.Counter;
import com.tracex.model.Recall;
import com.tracex.model.User;
import com.tracex.repository.BatchRepository;
import com.tracex.service.ai.RecallNoticeService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Recall centre (pick-list #7). Starting a recall puts every covered batch on hold (no dispatch, out of the
 * FEFO queue, a recall message on its QR page) and lists every shipment so the team can contact each buyer.
 * Closing it lifts the holds. Covered batches come from the lot family: the same source lot, or only the
 * starting batch.
 */
@Service
public class RecallService {

    public static final String SCOPE_LOT = "LOT";
    public static final String SCOPE_BATCH = "BATCH";

    static final Map<String, String> REASONS = reasons();
    static final int MAX_LIST = 200;
    private static final int MIN_DETAIL = 10;
    private static final int MAX_DETAIL = 1000;
    private static final int MIN_BUYER_NOTICE = 40;
    private static final int MAX_BUYER_NOTICE = 4000;
    private static final int MIN_SHOPPER_MESSAGE = 10;
    private static final int MAX_SHOPPER_MESSAGE = 300;
    private static final int MAX_CLOSE_NOTE = 1000;

    private final BatchRepository batchRepository;
    private final LotFamilyService lotFamilyService;
    private final RecallNoticeService noticeService;
    private final MongoTemplate mongoTemplate;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final Clock clock;

    @Value("${tracex.business.timezone:Asia/Kolkata}")
    private String businessTimezone = "Asia/Kolkata";

    public RecallService(BatchRepository batchRepository, LotFamilyService lotFamilyService, RecallNoticeService noticeService,
                         MongoTemplate mongoTemplate, AuditService auditService, NotificationService notificationService,
                         Clock clock) {
        this.batchRepository = batchRepository;
        this.lotFamilyService = lotFamilyService;
        this.noticeService = noticeService;
        this.mongoTemplate = mongoTemplate;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    private static Map<String, String> reasons() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("CONTAMINATION", "Contamination or spoilage");
        m.put("FOREIGN_OBJECT", "Something in the product");
        m.put("UNDECLARED_ALLERGEN", "Allergen not on the label");
        m.put("LABEL_ERROR", "Wrong label or date");
        m.put("FAILED_INSPECTION", "Failed quality inspection");
        m.put("SHOPPER_REPORTS", "Problems reported by shoppers");
        m.put("OTHER", "Other");
        return m;
    }

    /** The batches, shipments and text a recall would have, worked out the same way for preview and start. */
    private record Scope(Batch start, String scope, String lotCode, String reasonCategory, String reasonDetail,
                         List<Batch> batches) {
    }

    // ---------- preview and start ----------

    public RecallPreviewDto preview(User user, RecallPreviewRequest req) {
        if (req == null) throw new ValidationException("batchId", "Choose the batch to recall");
        Scope s = resolveScope(req.batchId(), req.scope(), req.reasonCategory(), req.reasonDetail(), new ArrayList<>());
        RecallNoticeService.Notice notice = noticeService.draft(user, facts(s), req.ai() == null || req.ai());
        List<Recall.RecallBatch> batches = snapshotBatches(s.batches());
        return new RecallPreviewDto(s.scope(), s.lotCode(), s.start().getProductName(), s.start().getSku(),
                REASONS.get(s.reasonCategory()), batches, snapshotShipments(s.batches()), totalProduced(batches),
                totalDispatched(batches), notice.buyerNotice(), notice.shopperMessage(), notice.draftedBy(), notice.aiNote());
    }

    public RecallDto start(User actor, RecallCreateRequest req) {
        if (req == null) throw new ValidationException("batchId", "Choose the batch to recall");
        List<FieldErrorDto> errors = new ArrayList<>();
        String buyerNotice = trim(req.buyerNotice());
        String shopperMessage = trim(req.shopperMessage());
        if (buyerNotice.length() < MIN_BUYER_NOTICE || buyerNotice.length() > MAX_BUYER_NOTICE) {
            errors.add(new FieldErrorDto("buyerNotice", "Write the buyer notice in " + MIN_BUYER_NOTICE + " to " + MAX_BUYER_NOTICE + " characters"));
        }
        if (shopperMessage.length() < MIN_SHOPPER_MESSAGE || shopperMessage.length() > MAX_SHOPPER_MESSAGE) {
            errors.add(new FieldErrorDto("shopperMessage", "Write the QR page message in " + MIN_SHOPPER_MESSAGE + " to " + MAX_SHOPPER_MESSAGE + " characters"));
        }
        Scope s = resolveScope(req.batchId(), req.scope(), req.reasonCategory(), req.reasonDetail(), errors);

        if (s.start().getRecallHold() != null) {
            throw new ApiException(ErrorCode.CONFLICT,
                    "Batch " + s.start().getBatchCode() + " is already under recall " + s.start().getRecallHold().getRecallCode(),
                    HttpStatus.CONFLICT);
        }

        Instant now = clock.instant();
        String actorName = actor != null ? actor.getUsername() : "system";
        Recall recall = new Recall();
        recall.setRecallCode(nextCode());
        recall.setStatus(Recall.OPEN);
        recall.setScope(s.scope());
        recall.setStartingBatchId(s.start().getId());
        recall.setStartingBatchCode(s.start().getBatchCode());
        recall.setSourceLotCode(s.lotCode());
        recall.setProductName(s.start().getProductName());
        recall.setSku(s.start().getSku());
        recall.setReasonCategory(s.reasonCategory());
        recall.setReasonDetail(s.reasonDetail());
        recall.setBuyerNotice(buyerNotice);
        recall.setShopperMessage(shopperMessage);
        recall.setNoticeDraftedBy(draftedBy(req.noticeDraftedBy()));
        recall.setBatches(snapshotBatches(s.batches()));
        recall.setShipments(snapshotShipments(s.batches()));
        recall.setStartedBy(actorName);
        recall.setStartedAt(now);
        recall = mongoTemplate.insert(recall);

        // Hold every covered batch that no other open recall holds yet
        List<String> ids = s.batches().stream().map(Batch::getId).toList();
        Batch.RecallHold hold = new Batch.RecallHold(recall.getId(), recall.getRecallCode(), now, shopperMessage);
        mongoTemplate.updateMulti(
                new Query(new Criteria().andOperator(Criteria.where("_id").in(ids), Criteria.where("recallHold").is(null))),
                new Update().set("recallHold", hold).set("updatedAt", now),
                Batch.class);
        Query heldQuery = new Query(Criteria.where("recallHold.recallId").is(recall.getId()));
        heldQuery.fields().include("_id");
        Set<String> heldIds = mongoTemplate.find(heldQuery, Batch.class).stream().map(Batch::getId).collect(Collectors.toSet());
        for (Recall.RecallBatch b : recall.getBatches()) {
            b.setHeldByThisRecall(heldIds.contains(b.getBatchId()));
        }
        recall = mongoTemplate.save(recall);

        String codes = recall.getBatches().stream().map(Recall.RecallBatch::getBatchCode).collect(Collectors.joining(", "));
        Map<String, Object> after = new LinkedHashMap<>();
        after.put("status", Recall.OPEN);
        after.put("scope", recall.getScope());
        after.put("batches", codes);
        after.put("shipments", recall.getShipments().size());
        auditService.record(actor != null ? actor.getId() : null, actorName, "RECALL_STARTED", "RECALL", recall.getId(),
                "Recall " + recall.getRecallCode() + " started for " + recall.getProductName() + " (" + codes + ")",
                null, after, REASONS.get(recall.getReasonCategory()) + ": " + recall.getReasonDetail());
        notificationService.recallStarted(actor, recall.getId(), recall.getRecallCode(), recall.getProductName(),
                recall.getBatches().size(), recall.getShipments().size());
        heldIds.forEach(id -> notificationService.broadcastChange("batch:updated", id));
        return toDto(recall);
    }

    // ---------- reading ----------

    public List<RecallSummaryDto> list(String status) {
        Query query = new Query();
        if (status != null && !status.isBlank()) {
            String st = status.trim().toUpperCase(Locale.ROOT);
            if (!Recall.OPEN.equals(st) && !Recall.CLOSED.equals(st)) {
                throw new ValidationException("status", "Use OPEN or CLOSED");
            }
            query.addCriteria(Criteria.where("status").is(st));
        }
        query.with(Sort.by(Sort.Order.desc("startedAt"), Sort.Order.desc("_id"))).limit(MAX_LIST);
        return mongoTemplate.find(query, Recall.class).stream().map(RecallService::toSummary).toList();
    }

    public RecallDto get(String id) {
        return toDto(find(id));
    }

    // ---------- working the recall ----------

    public RecallDto markContacted(User actor, String id, String shipmentId, Boolean contacted) {
        if (contacted == null) throw new ValidationException("contacted", "Say whether the buyer was contacted");
        Recall recall = find(id);
        if (!Recall.OPEN.equals(recall.getStatus())) {
            throw new ApiException(ErrorCode.CONFLICT, "This recall is closed", HttpStatus.CONFLICT);
        }
        Recall.RecallShipment shipment = recall.getShipments().stream().filter(sh -> sh.getId().equals(shipmentId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Shipment not found on this recall"));
        boolean c = contacted;
        String actorName = actor != null ? actor.getUsername() : "system";
        Update update = new Update().set("shipments.$.contacted", c)
                .set("shipments.$.contactedAt", c ? clock.instant() : null)
                .set("shipments.$.contactedBy", c ? actorName : null);
        UpdateResult result = mongoTemplate.updateFirst(
                new Query(new Criteria().andOperator(Criteria.where("_id").is(id), Criteria.where("status").is(Recall.OPEN),
                        Criteria.where("shipments.id").is(shipmentId))),
                update, Recall.class);
        if (result.getMatchedCount() == 0) {
            throw new ApiException(ErrorCode.CONFLICT, "This recall is closed", HttpStatus.CONFLICT);
        }
        if (shipment.isContacted() != c) {
            auditService.record(actor != null ? actor.getId() : null, actorName,
                    c ? "RECALL_BUYER_CONTACTED" : "RECALL_BUYER_UNMARKED", "RECALL", id,
                    "Recall " + recall.getRecallCode() + ": buyer of batch " + shipment.getBatchCode()
                            + (c ? " marked as contacted" : " marked as not contacted"));
        }
        return get(id);
    }

    public RecallDto close(User actor, String id, RecallCloseRequest req) {
        String note = req == null ? "" : trim(req.note());
        if (note.length() > MAX_CLOSE_NOTE) {
            throw new ValidationException("note", "Keep the note under " + MAX_CLOSE_NOTE + " characters");
        }
        Recall existing = find(id);
        if (!Recall.OPEN.equals(existing.getStatus())) {
            throw new ApiException(ErrorCode.CONFLICT, "This recall is already closed", HttpStatus.CONFLICT);
        }
        Instant now = clock.instant();
        String actorName = actor != null ? actor.getUsername() : "system";
        Recall closed = mongoTemplate.findAndModify(
                new Query(new Criteria().andOperator(Criteria.where("_id").is(id), Criteria.where("status").is(Recall.OPEN))),
                new Update().set("status", Recall.CLOSED).set("closedBy", actorName).set("closedAt", now)
                        .set("closeNote", note.isEmpty() ? null : note),
                FindAndModifyOptions.options().returnNew(true), Recall.class);
        if (closed == null) {
            throw new ApiException(ErrorCode.CONFLICT, "This recall is already closed", HttpStatus.CONFLICT);
        }

        Query heldQuery = new Query(Criteria.where("recallHold.recallId").is(id));
        heldQuery.fields().include("_id");
        List<String> heldIds = mongoTemplate.find(heldQuery, Batch.class).stream().map(Batch::getId).toList();
        mongoTemplate.updateMulti(new Query(Criteria.where("recallHold.recallId").is(id)),
                new Update().unset("recallHold").set("updatedAt", now), Batch.class);

        Map<String, Object> before = Map.of("status", Recall.OPEN);
        Map<String, Object> after = Map.of("status", Recall.CLOSED, "batchesReleased", heldIds.size());
        auditService.record(actor != null ? actor.getId() : null, actorName, "RECALL_CLOSED", "RECALL", id,
                "Recall " + closed.getRecallCode() + " closed; " + heldIds.size() + " batches released from hold",
                before, after, note.isEmpty() ? null : note);
        notificationService.recallClosed(actor, id, closed.getRecallCode(), closed.getProductName());
        heldIds.forEach(batchId -> notificationService.broadcastChange("batch:updated", batchId));
        return toDto(closed);
    }

    // ---------- helpers ----------

    private Recall find(String id) {
        Recall recall = id == null ? null : mongoTemplate.findById(id, Recall.class);
        if (recall == null) throw new ResourceNotFoundException("Recall not found");
        return recall;
    }

    private Scope resolveScope(String batchId, String rawScope, String rawCategory, String rawDetail, List<FieldErrorDto> errors) {
        String scope = rawScope == null || rawScope.isBlank() ? SCOPE_LOT : rawScope.trim().toUpperCase(Locale.ROOT);
        if (!SCOPE_LOT.equals(scope) && !SCOPE_BATCH.equals(scope)) {
            errors.add(new FieldErrorDto("scope", "Choose the whole lot or this batch only"));
        }
        String category = rawCategory == null ? "" : rawCategory.trim().toUpperCase(Locale.ROOT);
        if (!REASONS.containsKey(category)) {
            errors.add(new FieldErrorDto("reasonCategory", "Choose a reason"));
        }
        String detail = trim(rawDetail);
        if (detail.length() < MIN_DETAIL || detail.length() > MAX_DETAIL) {
            errors.add(new FieldErrorDto("reasonDetail", "Describe the problem in " + MIN_DETAIL + " to " + MAX_DETAIL + " characters"));
        }
        if (batchId == null || batchId.isBlank()) {
            errors.add(new FieldErrorDto("batchId", "Choose the batch to recall"));
        }
        if (!errors.isEmpty()) {
            throw new ValidationException(errors);
        }

        Batch start = batchRepository.findById(batchId).orElseThrow(() -> new ResourceNotFoundException("Batch not found"));
        if (start.isDeleted()) throw new ResourceNotFoundException("Batch not found");

        String lot = start.getSourceLotCode() == null ? "" : start.getSourceLotCode().trim();
        List<Batch> batches;
        if (SCOPE_LOT.equals(scope) && !lot.isEmpty()) {
            batches = new ArrayList<>(lotFamilyService.findActiveFamily(lot));
            if (batches.stream().noneMatch(b -> b.getId().equals(start.getId()))) batches.add(0, start);
        } else {
            scope = SCOPE_BATCH; // a batch without a lot code can only be recalled on its own
            batches = List.of(start);
        }
        return new Scope(start, scope, lot, category, detail, batches);
    }

    private static RecallNoticeService.Facts facts(Scope s) {
        return new RecallNoticeService.Facts(s.start().getProductName(), s.start().getSku(), s.lotCode(), s.batches(),
                REASONS.get(s.reasonCategory()), s.reasonDetail());
    }

    private static List<Recall.RecallBatch> snapshotBatches(List<Batch> batches) {
        List<Recall.RecallBatch> out = new ArrayList<>();
        for (Batch b : batches) {
            Recall.RecallBatch rb = new Recall.RecallBatch();
            rb.setBatchId(b.getId());
            rb.setBatchCode(b.getBatchCode());
            rb.setProductName(b.getProductName());
            rb.setPackDate(b.getPackDate());
            rb.setExpiryDate(b.getExpiryDate());
            rb.setQuantityProduced(b.getQuantityProduced());
            // Batches dispatched before partial dispatch existed shipped everything but never counted it
            boolean legacyDispatched = "DISPATCHED".equals(b.getLifecycleState()) && b.getQuantityDispatched() == 0;
            rb.setQuantityDispatched(legacyDispatched ? b.getQuantityProduced() : b.getQuantityDispatched());
            rb.setUnit(b.getUnit());
            rb.setLifecycleState(b.getLifecycleState());
            rb.setHeldByThisRecall(b.getRecallHold() == null);
            out.add(rb);
        }
        return out;
    }

    private static List<Recall.RecallShipment> snapshotShipments(List<Batch> batches) {
        List<Recall.RecallShipment> out = new ArrayList<>();
        for (LotFamilyDto.ShipmentDto sh : LotFamilyService.shipmentsOf(batches)) {
            Recall.RecallShipment rs = new Recall.RecallShipment();
            rs.setId(UUID.randomUUID().toString());
            rs.setBatchId(sh.getBatchId());
            rs.setBatchCode(sh.getBatchCode());
            rs.setDispatchDate(sh.getDispatchDate());
            rs.setBuyerName(sh.getBuyerName());
            rs.setQuantity(sh.getQuantity());
            rs.setUnit(sh.getUnit());
            out.add(rs);
        }
        return out;
    }

    private static int totalProduced(List<Recall.RecallBatch> batches) {
        return batches.stream().mapToInt(Recall.RecallBatch::getQuantityProduced).sum();
    }

    private static int totalDispatched(List<Recall.RecallBatch> batches) {
        return batches.stream().mapToInt(Recall.RecallBatch::getQuantityDispatched).sum();
    }

    private static int contactedCount(Recall r) {
        return (int) r.getShipments().stream().filter(Recall.RecallShipment::isContacted).count();
    }

    private static RecallSummaryDto toSummary(Recall r) {
        return new RecallSummaryDto(r.getId(), r.getRecallCode(), r.getStatus(), r.getScope(), r.getProductName(), r.getSku(),
                r.getSourceLotCode(), r.getStartingBatchCode(), r.getReasonCategory(), REASONS.getOrDefault(r.getReasonCategory(), "Other"),
                r.getBatches().size(), r.getShipments().size(), contactedCount(r), r.getStartedBy(), r.getStartedAt(), r.getClosedAt());
    }

    private static RecallDto toDto(Recall r) {
        return new RecallDto(r.getId(), r.getRecallCode(), r.getStatus(), r.getScope(), r.getStartingBatchId(),
                r.getStartingBatchCode(), r.getSourceLotCode(), r.getProductName(), r.getSku(), r.getReasonCategory(),
                REASONS.getOrDefault(r.getReasonCategory(), "Other"), r.getReasonDetail(), r.getBuyerNotice(), r.getShopperMessage(),
                r.getNoticeDraftedBy(), r.getBatches(), r.getShipments(), totalProduced(r.getBatches()),
                totalDispatched(r.getBatches()), contactedCount(r), r.getStartedBy(), r.getStartedAt(), r.getClosedBy(),
                r.getClosedAt(), r.getCloseNote());
    }

    private String nextCode() {
        YearMonth ym = YearMonth.from(clock.instant().atZone(ZoneId.of(businessTimezone)));
        String prefix = "RC-" + ym.getYear() + "-" + String.format("%02d", ym.getMonthValue());
        String key = "recall_" + prefix;
        Counter counter = mongoTemplate.findAndModify(Query.query(Criteria.where("_id").is(key)),
                new Update().inc("seq", 1).setOnInsert("_id", key),
                FindAndModifyOptions.options().upsert(true).returnNew(true), Counter.class);
        long seq = counter != null ? counter.getSeq() : 1L;
        return prefix + "-" + (seq <= 999 ? String.format("%03d", seq) : String.valueOf(seq));
    }

    /** Only the two AI providers or the template may be recorded as the notice's first draft. */
    private static String draftedBy(String raw) {
        String v = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        return Set.of("gemini", "nvidia").contains(v) ? v : "template";
    }

    private static String trim(String s) {
        return s == null ? "" : s.trim();
    }
}
