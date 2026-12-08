package com.tracex.dto;

import java.time.LocalDate;
import java.util.List;

/**
 * Lot family view (pick-list #22): every active batch made from the same source lot, and every shipment
 * of those batches. This answers "where did this lot go?", the first question in a recall.
 */
public class LotFamilyDto {

    private final String sourceLotCode;
    private final String village;
    private final List<BatchSummaryDto> batches;
    private final List<ShipmentDto> shipments;
    private final int totalProduced;
    private final int totalDispatched;

    public LotFamilyDto(String sourceLotCode, String village, List<BatchSummaryDto> batches, List<ShipmentDto> shipments) {
        this.sourceLotCode = sourceLotCode;
        this.village = village;
        this.batches = batches;
        this.shipments = shipments;
        this.totalProduced = batches.stream().mapToInt(BatchSummaryDto::getQuantityProduced).sum();
        this.totalDispatched = batches.stream().mapToInt(BatchSummaryDto::getQuantityDispatched).sum();
    }

    public String getSourceLotCode() { return sourceLotCode; }
    public String getVillage() { return village; }
    public List<BatchSummaryDto> getBatches() { return batches; }
    public List<ShipmentDto> getShipments() { return shipments; }
    public int getTotalProduced() { return totalProduced; }
    public int getTotalDispatched() { return totalDispatched; }

    public static class ShipmentDto {
        private final String batchId;
        private final String batchCode;
        private final String productName;
        private final LocalDate dispatchDate;
        private final String buyerName;
        private final Integer quantity;
        private final String unit;

        public ShipmentDto(String batchId, String batchCode, String productName, LocalDate dispatchDate,
                           String buyerName, Integer quantity, String unit) {
            this.batchId = batchId;
            this.batchCode = batchCode;
            this.productName = productName;
            this.dispatchDate = dispatchDate;
            this.buyerName = buyerName;
            this.quantity = quantity;
            this.unit = unit;
        }

        public String getBatchId() { return batchId; }
        public String getBatchCode() { return batchCode; }
        public String getProductName() { return productName; }
        public LocalDate getDispatchDate() { return dispatchDate; }
        public String getBuyerName() { return buyerName; }
        public Integer getQuantity() { return quantity; }
        public String getUnit() { return unit; }
    }
}
