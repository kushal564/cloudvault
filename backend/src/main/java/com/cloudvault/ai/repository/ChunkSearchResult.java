package com.cloudvault.ai.repository;

import java.util.UUID;

/**
 * Projection interface for native PostgreSQL PGVector similarity queries.
 */
public interface ChunkSearchResult {
    UUID getId();
    UUID getFileId();
    String getOriginalFilename();
    int getChunkIndex();
    String getContent();
    int getTokenCount();
    double getSimilarity();
}
