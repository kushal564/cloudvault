package com.cloudvault.analytics.entity;

/**
 * Persistent storage activity event types used to track historical daily upload and deletion counts
 * independently of mutable active FileRecord state.
 */
public enum StorageActivityEventType {
    UPLOAD,
    SOFT_DELETE,
    PERMANENT_DELETE
}
