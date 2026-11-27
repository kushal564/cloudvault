package com.cloudvault.tenant.entity;

public enum SubscriptionPlan {
    FREE(1_000_000_000L, 1000),             // 1 GB = exactly 1,000,000,000 bytes (decimal GB)
    PRO(100_000_000_000L, 50000),           // 100 GB
    ENTERPRISE(1_000_000_000_000L, 500000); // 1 TB

    private final long maxStorageBytes;
    private final int maxFiles;

    SubscriptionPlan(long maxStorageBytes, int maxFiles) {
        this.maxStorageBytes = maxStorageBytes;
        this.maxFiles = maxFiles;
    }

    public long getMaxStorageBytes() {
        return maxStorageBytes;
    }

    public int getMaxFiles() {
        return maxFiles;
    }
}
