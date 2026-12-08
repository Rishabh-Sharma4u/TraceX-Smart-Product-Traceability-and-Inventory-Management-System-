package com.tracex.model;

import com.tracex.util.BatchLocalDateValueConverter;
import org.springframework.data.annotation.Id;
import org.springframework.data.convert.ValueConverter;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * A product recall (recall centre). It keeps a snapshot of the batches it covers and of every shipment made
 * from them, so the list of buyers to contact does not change while the team works through it.
 */
@Document(collection = "recalls")
public class Recall {

    public static final String OPEN = "OPEN";
    public static final String CLOSED = "CLOSED";

    @Id
    private String id;
    private String recallCode;
    private String status = OPEN;
    /** LOT: every active batch from the same source lot. BATCH: only the starting batch. */
    private String scope;
    private String startingBatchId;
    private String startingBatchCode;
    private String sourceLotCode;
    private String productName;
    private String sku;
    private String reasonCategory;
    private String reasonDetail;
    private String buyerNotice;
    private String shopperMessage;
    /** "gemini" or "nvidia" when the notice started as an AI draft, otherwise "template". */
    private String noticeDraftedBy;
    private List<RecallBatch> batches = new ArrayList<>();
    private List<RecallShipment> shipments = new ArrayList<>();
    private String startedBy;
    private Instant startedAt;
    private String closedBy;
    private Instant closedAt;
    private String closeNote;

    public static class RecallBatch {
        private String batchId;
        private String batchCode;
        private String productName;
        @ValueConverter(BatchLocalDateValueConverter.class)
        private LocalDate packDate;
        @ValueConverter(BatchLocalDateValueConverter.class)
        private LocalDate expiryDate;
        private int quantityProduced;
        private int quantityDispatched;
        private String unit;
        private String lifecycleState;
        /** False when another open recall already held this batch; that recall keeps the hold. */
        private boolean heldByThisRecall;

        public String getBatchId() { return batchId; }
        public void setBatchId(String batchId) { this.batchId = batchId; }
        public String getBatchCode() { return batchCode; }
        public void setBatchCode(String batchCode) { this.batchCode = batchCode; }
        public String getProductName() { return productName; }
        public void setProductName(String productName) { this.productName = productName; }
        public LocalDate getPackDate() { return packDate; }
        public void setPackDate(LocalDate packDate) { this.packDate = packDate; }
        public LocalDate getExpiryDate() { return expiryDate; }
        public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }
        public int getQuantityProduced() { return quantityProduced; }
        public void setQuantityProduced(int quantityProduced) { this.quantityProduced = quantityProduced; }
        public int getQuantityDispatched() { return quantityDispatched; }
        public void setQuantityDispatched(int quantityDispatched) { this.quantityDispatched = quantityDispatched; }
        public String getUnit() { return unit; }
        public void setUnit(String unit) { this.unit = unit; }
        public String getLifecycleState() { return lifecycleState; }
        public void setLifecycleState(String lifecycleState) { this.lifecycleState = lifecycleState; }
        public boolean isHeldByThisRecall() { return heldByThisRecall; }
        public void setHeldByThisRecall(boolean heldByThisRecall) { this.heldByThisRecall = heldByThisRecall; }
    }

    public static class RecallShipment {
        private String id;
        private String batchId;
        private String batchCode;
        @ValueConverter(BatchLocalDateValueConverter.class)
        private LocalDate dispatchDate;
        private String buyerName;
        private Integer quantity;
        private String unit;
        private boolean contacted;
        private Instant contactedAt;
        private String contactedBy;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getBatchId() { return batchId; }
        public void setBatchId(String batchId) { this.batchId = batchId; }
        public String getBatchCode() { return batchCode; }
        public void setBatchCode(String batchCode) { this.batchCode = batchCode; }
        public LocalDate getDispatchDate() { return dispatchDate; }
        public void setDispatchDate(LocalDate dispatchDate) { this.dispatchDate = dispatchDate; }
        public String getBuyerName() { return buyerName; }
        public void setBuyerName(String buyerName) { this.buyerName = buyerName; }
        public Integer getQuantity() { return quantity; }
        public void setQuantity(Integer quantity) { this.quantity = quantity; }
        public String getUnit() { return unit; }
        public void setUnit(String unit) { this.unit = unit; }
        public boolean isContacted() { return contacted; }
        public void setContacted(boolean contacted) { this.contacted = contacted; }
        public Instant getContactedAt() { return contactedAt; }
        public void setContactedAt(Instant contactedAt) { this.contactedAt = contactedAt; }
        public String getContactedBy() { return contactedBy; }
        public void setContactedBy(String contactedBy) { this.contactedBy = contactedBy; }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getRecallCode() { return recallCode; }
    public void setRecallCode(String recallCode) { this.recallCode = recallCode; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getScope() { return scope; }
    public void setScope(String scope) { this.scope = scope; }
    public String getStartingBatchId() { return startingBatchId; }
    public void setStartingBatchId(String startingBatchId) { this.startingBatchId = startingBatchId; }
    public String getStartingBatchCode() { return startingBatchCode; }
    public void setStartingBatchCode(String startingBatchCode) { this.startingBatchCode = startingBatchCode; }
    public String getSourceLotCode() { return sourceLotCode; }
    public void setSourceLotCode(String sourceLotCode) { this.sourceLotCode = sourceLotCode; }
    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }
    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
    public String getReasonCategory() { return reasonCategory; }
    public void setReasonCategory(String reasonCategory) { this.reasonCategory = reasonCategory; }
    public String getReasonDetail() { return reasonDetail; }
    public void setReasonDetail(String reasonDetail) { this.reasonDetail = reasonDetail; }
    public String getBuyerNotice() { return buyerNotice; }
    public void setBuyerNotice(String buyerNotice) { this.buyerNotice = buyerNotice; }
    public String getShopperMessage() { return shopperMessage; }
    public void setShopperMessage(String shopperMessage) { this.shopperMessage = shopperMessage; }
    public String getNoticeDraftedBy() { return noticeDraftedBy; }
    public void setNoticeDraftedBy(String noticeDraftedBy) { this.noticeDraftedBy = noticeDraftedBy; }
    public List<RecallBatch> getBatches() { return batches; }
    public void setBatches(List<RecallBatch> batches) { this.batches = batches; }
    public List<RecallShipment> getShipments() { return shipments; }
    public void setShipments(List<RecallShipment> shipments) { this.shipments = shipments; }
    public String getStartedBy() { return startedBy; }
    public void setStartedBy(String startedBy) { this.startedBy = startedBy; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public String getClosedBy() { return closedBy; }
    public void setClosedBy(String closedBy) { this.closedBy = closedBy; }
    public Instant getClosedAt() { return closedAt; }
    public void setClosedAt(Instant closedAt) { this.closedAt = closedAt; }
    public String getCloseNote() { return closeNote; }
    public void setCloseNote(String closeNote) { this.closeNote = closeNote; }
}
