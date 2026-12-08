package com.tracex.dto;

import com.tracex.model.Recall;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.List;

/** Requests and answers of the recall centre. */
public final class RecallDtos {

    private RecallDtos() {
    }

    /** What the person starting a recall chose. {@code ai} asks for an AI draft of the notices (preview only). */
    public record RecallPreviewRequest(String batchId, String scope, String reasonCategory, String reasonDetail, Boolean ai) {
    }

    public record RecallCreateRequest(String batchId, String scope, String reasonCategory, String reasonDetail,
                                      String buyerNotice, String shopperMessage, String noticeDraftedBy) {
    }

    public record ShipmentContactRequest(Boolean contacted) {
    }

    public record RecallCloseRequest(String note) {
    }

    /** Everything a recall would cover, and draft notices, before anything is saved. */
    public record RecallPreviewDto(
            String scope,
            String sourceLotCode,
            String productName,
            String sku,
            String reasonLabel,
            List<Recall.RecallBatch> batches,
            List<Recall.RecallShipment> shipments,
            int totalProduced,
            int totalDispatched,
            String buyerNotice,
            String shopperMessage,
            String noticeDraftedBy,
            @Schema(nullable = true) String aiNote) {
    }

    public record RecallSummaryDto(
            String id,
            String recallCode,
            String status,
            String scope,
            String productName,
            String sku,
            String sourceLotCode,
            String startingBatchCode,
            String reasonCategory,
            String reasonLabel,
            int batchCount,
            int shipmentCount,
            int contactedCount,
            String startedBy,
            Instant startedAt,
            @Schema(nullable = true) Instant closedAt) {
    }

    public record RecallDto(
            String id,
            String recallCode,
            String status,
            String scope,
            String startingBatchId,
            String startingBatchCode,
            String sourceLotCode,
            String productName,
            String sku,
            String reasonCategory,
            String reasonLabel,
            String reasonDetail,
            String buyerNotice,
            String shopperMessage,
            String noticeDraftedBy,
            List<Recall.RecallBatch> batches,
            List<Recall.RecallShipment> shipments,
            int totalProduced,
            int totalDispatched,
            int contactedCount,
            String startedBy,
            Instant startedAt,
            @Schema(nullable = true) String closedBy,
            @Schema(nullable = true) Instant closedAt,
            @Schema(nullable = true) String closeNote) {
    }
}
