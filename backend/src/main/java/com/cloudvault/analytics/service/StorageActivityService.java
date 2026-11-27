package com.cloudvault.analytics.service;

import com.cloudvault.analytics.dto.UploadActivityResponse;
import com.cloudvault.analytics.entity.StorageActivityEvent;
import com.cloudvault.analytics.entity.StorageActivityEventType;
import com.cloudvault.analytics.repository.StorageActivityEventRepository;
import com.cloudvault.audit.entity.AuditLog;
import com.cloudvault.audit.repository.AuditLogRepository;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.tenant.entity.Tenant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class StorageActivityService {

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE;

    private final StorageActivityEventRepository activityRepository;
    private final FileRepository fileRepository;
    private final AuditLogRepository auditLogRepository;

    /**
     * Resolve client/tenant reporting timezone using standard IANA ZoneId rules without manual offset arithmetic.
     */
    public ZoneId resolveZoneId(String queryTimezone, String headerTimezone) {
        for (String candidate : List.of(
                queryTimezone != null ? queryTimezone : "",
                headerTimezone != null ? headerTimezone : "")) {
            String trimmed = candidate.trim();
            if (!trimmed.isEmpty()) {
                try {
                    return ZoneId.of(trimmed);
                } catch (DateTimeException ex) {
                    log.debug("Ignoring invalid reporting timezone '{}': {}", trimmed, ex.getMessage());
                }
            }
        }
        return ZoneOffset.UTC;
    }

    @Transactional
    public void recordUpload(Tenant tenant, UUID fileId, long fileSize, Instant occurredAt) {
        if (tenant == null || fileId == null) {
            return;
        }
        if (activityRepository.existsByTenantIdAndFileIdAndEventType(
                tenant.getId(), fileId, StorageActivityEventType.UPLOAD)) {
            return;
        }
        StorageActivityEvent event = StorageActivityEvent.builder()
                .id(UUID.randomUUID())
                .tenant(tenant)
                .fileId(fileId)
                .eventType(StorageActivityEventType.UPLOAD)
                .fileSize(Math.max(0L, fileSize))
                .createdAt(occurredAt != null ? occurredAt : Instant.now())
                .build();
        activityRepository.save(event);
    }

    @Transactional
    public void recordSoftDelete(Tenant tenant, UUID fileId, long fileSize, Instant occurredAt) {
        if (tenant == null || fileId == null) {
            return;
        }
        StorageActivityEvent event = StorageActivityEvent.builder()
                .id(UUID.randomUUID())
                .tenant(tenant)
                .fileId(fileId)
                .eventType(StorageActivityEventType.SOFT_DELETE)
                .fileSize(Math.max(0L, fileSize))
                .createdAt(occurredAt != null ? occurredAt : Instant.now())
                .build();
        activityRepository.save(event);
    }

    /**
     * Records a deletion event only when an active (non-soft-deleted) file is permanently deleted directly,
     * preventing double-counting when a previously soft-deleted file is purged from the recycle bin.
     */
    @Transactional
    public void recordDirectPermanentDelete(Tenant tenant, UUID fileId, long fileSize, Instant occurredAt) {
        if (tenant == null || fileId == null) {
            return;
        }
        StorageActivityEvent event = StorageActivityEvent.builder()
                .id(UUID.randomUUID())
                .tenant(tenant)
                .fileId(fileId)
                .eventType(StorageActivityEventType.PERMANENT_DELETE)
                .fileSize(Math.max(0L, fileSize))
                .createdAt(occurredAt != null ? occurredAt : Instant.now())
                .build();
        activityRepository.save(event);
    }

    @Transactional(readOnly = true)
    public UploadActivityResponse getUploadActivity(UUID tenantId, int days, ZoneId reportingZone) {
        int validDays = (days == 30) ? 30 : 7;
        ZoneId zone = reportingZone != null ? reportingZone : ZoneOffset.UTC;

        LocalDate today = LocalDate.now(zone);
        LocalDate startDate = today.minusDays(validDays - 1L);
        Instant since = startDate.atStartOfDay(zone).toInstant();
        Instant until = today.plusDays(1L).atStartOfDay(zone).toInstant();

        List<StorageActivityEvent> events = activityRepository
                .findByTenantIdAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
                        tenantId, since, until);

        // [0] = uploadCount, [1] = uploadedBytes, [2] = deleteCount
        Map<String, long[]> dailyBuckets = new HashMap<>();
        for (StorageActivityEvent event : events) {
            if (event.getCreatedAt() == null) {
                continue;
            }
            String dateKey = LocalDate.ofInstant(event.getCreatedAt(), zone).format(DATE_FORMATTER);
            long[] counters = dailyBuckets.computeIfAbsent(dateKey, k -> new long[]{0L, 0L, 0L});
            switch (event.getEventType()) {
                case UPLOAD -> {
                    counters[0]++;
                    counters[1] += event.getFileSize();
                }
                case SOFT_DELETE, PERMANENT_DELETE -> counters[2]++;
            }
        }

        List<UploadActivityResponse.DailyUploadData> series = new ArrayList<>(validDays);
        for (int i = 0; i < validDays; i++) {
            LocalDate day = startDate.plusDays(i);
            String dateKey = day.format(DATE_FORMATTER);
            long[] counters = dailyBuckets.getOrDefault(dateKey, new long[]{0L, 0L, 0L});
            series.add(UploadActivityResponse.DailyUploadData.builder()
                    .date(dateKey)
                    .uploadCount(counters[0])
                    .uploadedBytes(counters[1])
                    .deleteCount(counters[2])
                    .build());
        }

        return UploadActivityResponse.builder()
                .period(validDays + "_days")
                .timezone(zone.getId())
                .data(series)
                .build();
    }

    /**
     * Backfills historical soft-deletions and pre-migration purged upload/delete audit logs on startup
     * in an idempotent manner so historical counts never disappear.
     */
    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void backfillHistoricalEvents() {
        try {
            for (FileRecord deletedFile : fileRepository.findByIsDeletedTrue()) {
                if (deletedFile.getDeletedAt() == null || deletedFile.getTenant() == null) {
                    continue;
                }
                UUID tenantId = deletedFile.getTenant().getId();
                UUID fileId = deletedFile.getId();
                if (!activityRepository.existsByTenantIdAndFileIdAndEventType(
                        tenantId, fileId, StorageActivityEventType.SOFT_DELETE)) {
                    UUID deterministicId = UUID.nameUUIDFromBytes(
                            ("FILE_SOFT_DELETE:" + fileId).getBytes(StandardCharsets.UTF_8));
                    if (!activityRepository.existsById(deterministicId)) {
                        activityRepository.save(StorageActivityEvent.builder()
                                .id(deterministicId)
                                .tenant(deletedFile.getTenant())
                                .fileId(fileId)
                                .eventType(StorageActivityEventType.SOFT_DELETE)
                                .fileSize(deletedFile.getFileSize())
                                .createdAt(deletedFile.getDeletedAt())
                                .build());
                    }
                }
            }

            List<AuditLog> fileAudits = auditLogRepository.findByActionInOrderByCreatedAtAsc(
                    List.of("UPLOAD_FILE", "DELETE_FILE"));
            for (AuditLog audit : fileAudits) {
                if (audit.getTenant() == null || audit.getResourceId() == null) {
                    continue;
                }
                UUID fileId;
                try {
                    fileId = UUID.fromString(audit.getResourceId());
                } catch (IllegalArgumentException ignored) {
                    continue;
                }

                UUID tenantId = audit.getTenant().getId();
                StorageActivityEventType type = "DELETE_FILE".equals(audit.getAction())
                        ? StorageActivityEventType.SOFT_DELETE
                        : StorageActivityEventType.UPLOAD;

                if (!activityRepository.existsByTenantIdAndFileIdAndEventType(tenantId, fileId, type)) {
                    UUID deterministicId = UUID.nameUUIDFromBytes(
                            ("AUDIT_" + type.name() + ":" + fileId).getBytes(StandardCharsets.UTF_8));
                    if (!activityRepository.existsById(deterministicId)) {
                        activityRepository.save(StorageActivityEvent.builder()
                                .id(deterministicId)
                                .tenant(audit.getTenant())
                                .fileId(fileId)
                                .eventType(type)
                                .fileSize(0L)
                                .createdAt(audit.getCreatedAt())
                                .build());
                    }
                }
            }
        } catch (Exception ex) {
            log.warn("Non-fatal error during historical storage activity backfill: {}", ex.getMessage());
        }
    }
}
