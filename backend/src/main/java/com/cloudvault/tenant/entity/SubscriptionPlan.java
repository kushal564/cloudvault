package com.cloudvault.tenant.entity;

public enum SubscriptionPlan {
    FREE(10L * 1024 * 1024 * 1024, 1000),         // 10 GB
    PRO(100L * 1024 * 1024 * 1024, 50000),       // 100 GB
    ENTERPRISE(1024L * 1024 * 1024 * 1024, 500000); // 1 TB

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
