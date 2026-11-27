package com.cloudvault.analytics.service;

import com.cloudvault.analytics.dto.UploadActivityResponse;
import com.cloudvault.analytics.entity.StorageActivityEvent;
import com.cloudvault.analytics.entity.StorageActivityEventType;
import com.cloudvault.analytics.repository.StorageActivityEventRepository;
import com.cloudvault.audit.repository.AuditLogRepository;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.tenant.entity.Tenant;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StorageActivityServiceTest {

    @Mock
    private StorageActivityEventRepository activityRepository;
    @Mock
    private FileRepository fileRepository;
    @Mock
    private AuditLogRepository auditLogRepository;

    @InjectMocks
    private StorageActivityService storageActivityService;

    @Test
    @DisplayName("Groups events strictly by reported IANA timezone (e.g. Asia/Kolkata across UTC midnight)")
    void testGetUploadActivity_TimezoneAwareAndTracksUploadsAndDeletions() {
        UUID tenantId = UUID.randomUUID();
        Tenant tenant = Tenant.builder().id(tenantId).name("Test Org").build();
        ZoneId istZone = ZoneId.of("Asia/Kolkata");
        LocalDate todayIst = LocalDate.now(istZone);

        // Simulate an event at 01:30 AM Asia/Kolkata on todayIst (which falls on previous calendar day in UTC!)
        Instant earlyMorningIst = ZonedDateTime.of(todayIst.getYear(), todayIst.getMonthValue(), todayIst.getDayOfMonth(),
                1, 30, 0, 0, istZone).toInstant();

        List<StorageActivityEvent> events = new ArrayList<>();
        long expectedBytes = 0L;
        for (int i = 0; i < 10; i++) {
            long size = 1000L * (i + 1);
            expectedBytes += size;
            events.add(StorageActivityEvent.builder()
                    .id(UUID.randomUUID())
                    .tenant(tenant)
                    .fileId(UUID.randomUUID())
                    .eventType(StorageActivityEventType.UPLOAD)
                    .fileSize(size)
                    .createdAt(earlyMorningIst.plusSeconds(i * 10L))
                    .build());
        }
        for (int i = 0; i < 2; i++) {
            events.add(StorageActivityEvent.builder()
                    .id(UUID.randomUUID())
                    .tenant(tenant)
                    .fileId(UUID.randomUUID())
                    .eventType(StorageActivityEventType.SOFT_DELETE)
                    .fileSize(1000L)
                    .createdAt(earlyMorningIst.plusSeconds(200 + i * 10L))
                    .build());
        }

        when(activityRepository.findByTenantIdAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
                eq(tenantId), any(Instant.class), any(Instant.class)))
                .thenReturn(events);

        UploadActivityResponse response = storageActivityService.getUploadActivity(tenantId, 7, istZone);

        assertEquals("7_days", response.getPeriod());
        assertEquals("Asia/Kolkata", response.getTimezone());
        assertEquals(7, response.getData().size());

        var todayBucket = response.getData().getLast();
        assertEquals(todayIst.toString(), todayBucket.getDate());
        assertEquals(10L, todayBucket.getUploadCount());
        assertEquals(expectedBytes, todayBucket.getUploadedBytes());
        assertEquals(2L, todayBucket.getDeleteCount());

        // Zero-activity days are preserved
        var firstDayBucket = response.getData().getFirst();
        assertEquals(0L, firstDayBucket.getUploadCount());
        assertEquals(0L, firstDayBucket.getDeleteCount());
    }

    @Test
    @DisplayName("Resolves valid IANA zone IDs and falls back safely on invalid input")
    void testResolveZoneId() {
        assertEquals(ZoneId.of("Asia/Kolkata"), storageActivityService.resolveZoneId("Asia/Kolkata", null));
        assertEquals(ZoneId.of("America/New_York"), storageActivityService.resolveZoneId(null, "America/New_York"));
        assertEquals(ZoneId.of("Z"), storageActivityService.resolveZoneId("Invalid/Zone", ""));
    }
}
