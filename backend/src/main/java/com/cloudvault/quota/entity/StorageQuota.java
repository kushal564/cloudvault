package com.cloudvault.quota.entity;

import com.cloudvault.tenant.entity.Tenant;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "storage_quotas")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StorageQuota {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false, unique = true)
    private Tenant tenant;

    @Column(name = "max_storage_bytes", nullable = false)
    private long maxStorageBytes;

    @Column(name = "used_storage_bytes", nullable = false)
    @Builder.Default
    private long usedStorageBytes = 0L;

    @Column(name = "reserved_storage_bytes", nullable = false)
    @Builder.Default
    private long reservedStorageBytes = 0L;

    @Column(name = "total_files", nullable = false)
    @Builder.Default
    private long totalFiles = 0L;

    @Column(name = "total_uploads", nullable = false)
    @Builder.Default
    private long totalUploads = 0L;

    @Column(name = "total_downloads", nullable = false)
    @Builder.Default
    private long totalDownloads = 0L;

    @Version
    @Column(nullable = false)
    @Builder.Default
    private long version = 0L;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public long getAvailableStorageBytes() {
        long consumed = usedStorageBytes + reservedStorageBytes;
        return Math.max(0, maxStorageBytes - consumed);
    }
}
