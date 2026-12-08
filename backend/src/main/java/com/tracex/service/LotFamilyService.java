package com.tracex.service;

import com.tracex.dto.BatchSummaryDto;
import com.tracex.dto.LotFamilyDto;
import com.tracex.exception.ResourceNotFoundException;
import com.tracex.model.Batch;
import com.tracex.repository.BatchRepository;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Lot family view (pick-list #22). Batches belong to the same family when their source lot code matches,
 * ignoring case and surrounding spaces. Archived batches are left out, the same as in the batch list.
 */
@Service
public class LotFamilyService {

    /** A farm lot feeds a handful of batches; this cap only guards against bad data. */
    static final int MAX_FAMILY_SIZE = 200;

    private final BatchRepository batchRepository;
    private final BatchService batchService;
    private final MongoTemplate mongoTemplate;

    public LotFamilyService(BatchRepository batchRepository, BatchService batchService, MongoTemplate mongoTemplate) {
        this.batchRepository = batchRepository;
        this.batchService = batchService;
        this.mongoTemplate = mongoTemplate;
    }

    public LotFamilyDto getFamily(String batchId, boolean includeArchivedStart) {
        Batch start = batchRepository.findById(batchId).orElseThrow(() -> new ResourceNotFoundException("Batch not found"));
        if (start.isDeleted() && !includeArchivedStart) {
            throw new ResourceNotFoundException("Batch not found");
        }
        String lot = start.getSourceLotCode() == null ? "" : start.getSourceLotCode().trim();
        if (lot.isEmpty()) {
            List<BatchSummaryDto> only = List.of(batchService.mapToSummary(start));
            return new LotFamilyDto("", start.getVillage(), only, shipmentsOf(List.of(start)));
        }

        List<Batch> family = new ArrayList<>(findActiveFamily(lot));
        if (family.stream().noneMatch(b -> b.getId().equals(start.getId()))) {
            family.add(0, start); // an archived starting batch, shown only to administrators
        }

        List<BatchSummaryDto> batches = family.stream().map(batchService::mapToSummary).toList();
        return new LotFamilyDto(lot, start.getVillage(), batches, shipmentsOf(family));
    }

    /** Active (not archived) batches whose source lot code matches, ignoring case and surrounding spaces. */
    public List<Batch> findActiveFamily(String lotCode) {
        String lot = lotCode == null ? "" : lotCode.trim();
        if (lot.isEmpty()) return List.of();
        Query query = new Query(new Criteria().andOperator(
                Criteria.where("sourceLotCode").regex("^\\s*" + Pattern.quote(lot) + "\\s*$", "i"),
                Criteria.where("isDeleted").ne(true)));
        query.with(Sort.by(Sort.Order.asc("packDate"), Sort.Order.asc("batchCode")));
        query.limit(MAX_FAMILY_SIZE);
        return mongoTemplate.find(query, Batch.class);
    }

    /** Every shipment of the given batches, newest first. Recall centre uses the same list. */
    public static List<LotFamilyDto.ShipmentDto> shipmentsOf(List<Batch> batches) {
        List<LotFamilyDto.ShipmentDto> shipments = new ArrayList<>();
        for (Batch b : batches) {
            List<Batch.DispatchHistoryEntry> history = b.getDispatchHistory();
            if (history != null && !history.isEmpty()) {
                for (Batch.DispatchHistoryEntry e : history) {
                    shipments.add(new LotFamilyDto.ShipmentDto(b.getId(), b.getBatchCode(), b.getProductName(),
                            e.getDispatchDate(), e.getBuyerName(), e.getQuantity(), b.getUnit()));
                }
            } else if (b.getDispatchDate() != null) {
                // Dispatched before shipment history existed: the whole batch went out at once
                shipments.add(new LotFamilyDto.ShipmentDto(b.getId(), b.getBatchCode(), b.getProductName(),
                        b.getDispatchDate(), b.getBuyerName(), b.getQuantityProduced(), b.getUnit()));
            }
        }
        shipments.sort(Comparator.comparing(LotFamilyDto.ShipmentDto::getDispatchDate,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return shipments;
    }
}
