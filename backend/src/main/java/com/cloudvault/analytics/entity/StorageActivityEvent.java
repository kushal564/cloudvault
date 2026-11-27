package com.cloudvault.analytics.entity;

import com.cloudvault.tenant.entity.Tenant;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * Append-only daily activity telemetry record for uploads and deletions.
 * Intentionally stores fileId without a foreign-key cascade so historical
 * upload and deletion metrics remain intact even after permanent S3/DB purge.
 */
@Entity
@Table(name = "storage_activity_events")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StorageActivityEvent {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Column(name = "file_id")
    private UUID fileId;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 50)
    private StorageActivityEventType eventType;

    @Column(name = "file_size", nullable = false)
    @Builder.Default
    private long fileSize = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
