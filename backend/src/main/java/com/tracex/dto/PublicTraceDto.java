package com.tracex.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public class PublicTraceDto {

    private String batchCode;
    private String productName;
    private String sku;
    private String village;

    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd")
    @Schema(type = "string", format = "date", example = "2026-09-15")
    private LocalDate packDate;

    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd")
    @Schema(type = "string", format = "date", example = "2026-12-15", nullable = true)
    private LocalDate expiryDate;

    private String status;
    /**
     * Shopper freshness from the best-before date alone, also for dispatched packs (UI fix wave 1):
     * READY, WARNING, URGENT or EXPIRED, or null when no best-before date is recorded.
     */
    @Schema(nullable = true, allowableValues = {"READY", "WARNING", "URGENT", "EXPIRED"})
    private String freshness;
    /** Whole days from today to the best-before date (0 or less once expired), or null with no date. */
    @Schema(nullable = true)
    private Long daysUntilExpiry;
    private QualityCheckPublicDto qualityCheck;
    private String traceabilityNote;

    @Schema(nullable = true)
    private String ingredients;
    private List<String> allergens = List.of();
    @Schema(nullable = true)
    private String storageInstructions;
    /** Set while an open recall covers this batch (recall centre): shown at the top of the QR page. */
    @Schema(nullable = true)
    private RecallPublicDto recall;

    public PublicTraceDto() {
    }

    public record RecallPublicDto(String recallCode, Instant startedAt, String message) {
    }

    public static class QualityCheckPublicDto {
        private String status;
        private Integer rating;
        private Instant inspectedAt;

        public QualityCheckPublicDto() {
        }

        public QualityCheckPublicDto(String status, Integer rating, Instant inspectedAt) {
            this.status = status;
            this.rating = rating;
            this.inspectedAt = inspectedAt;
        }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public Integer getRating() { return rating; }
        public void setRating(Integer rating) { this.rating = rating; }

        public Instant getInspectedAt() { return inspectedAt; }
        public void setInspectedAt(Instant inspectedAt) { this.inspectedAt = inspectedAt; }
    }

    public String getBatchCode() { return batchCode; }
    public void setBatchCode(String batchCode) { this.batchCode = batchCode; }

    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }

    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }

    public String getVillage() { return village; }
    public void setVillage(String village) { this.village = village; }

    public LocalDate getPackDate() { return packDate; }
    public void setPackDate(LocalDate packDate) { this.packDate = packDate; }

    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getFreshness() { return freshness; }
    public void setFreshness(String freshness) { this.freshness = freshness; }
    public Long getDaysUntilExpiry() { return daysUntilExpiry; }
    public void setDaysUntilExpiry(Long daysUntilExpiry) { this.daysUntilExpiry = daysUntilExpiry; }

    public QualityCheckPublicDto getQualityCheck() { return qualityCheck; }
    public void setQualityCheck(QualityCheckPublicDto qualityCheck) { this.qualityCheck = qualityCheck; }

    public String getTraceabilityNote() { return traceabilityNote; }
    public void setTraceabilityNote(String traceabilityNote) { this.traceabilityNote = traceabilityNote; }

    public String getIngredients() { return ingredients; }
    public void setIngredients(String ingredients) { this.ingredients = ingredients; }

    public List<String> getAllergens() { return allergens; }
    public void setAllergens(List<String> allergens) { this.allergens = allergens == null ? List.of() : allergens; }

    public String getStorageInstructions() { return storageInstructions; }
    public void setStorageInstructions(String storageInstructions) { this.storageInstructions = storageInstructions; }
    public RecallPublicDto getRecall() { return recall; }
    public void setRecall(RecallPublicDto recall) { this.recall = recall; }
}
