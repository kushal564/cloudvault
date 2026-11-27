package com.cloudvault.ai.service;

import com.cloudvault.ai.entity.DocumentChunk;
import com.cloudvault.ai.repository.ChunkSearchResult;
import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.cloudvault.file.entity.FileRecord;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class VectorSearchService {

    private final DocumentChunkRepository chunkRepository;
    private final GeminiClient geminiClient;

    /**
     * Default similarity threshold for cosine similarity (1.0 - distance).
     * Chunks below this threshold are considered irrelevant.
     */
    private static final double DEFAULT_SIMILARITY_THRESHOLD = 0.0;

    @Data
    @Builder
    @AllArgsConstructor
    public static class ScoredChunk {
        private DocumentChunk chunk;
        private double score;
    }

    /**
     * Search for similar document chunks using native PostgreSQL PGVector cosine similarity.
     * Searches directly inside PostgreSQL using the `<=>` cosine distance operator.
     * Tenant isolation is strictly enforced at the SQL query level (c.tenant_id = :tenantId).
     */
    @Transactional(readOnly = true)
    public List<ScoredChunk> searchSimilarChunks(UUID tenantId, UUID fileId, String query, int topK) {
        return searchSimilarChunks(tenantId, fileId, query, topK, DEFAULT_SIMILARITY_THRESHOLD);
    }

    @Transactional(readOnly = true)
    public List<ScoredChunk> searchSimilarChunks(UUID tenantId, UUID fileId, String query, int topK, double minSimilarity) {
        if (tenantId == null || query == null || query.isBlank()) {
            return List.of();
        }

        // 1. Native PostgreSQL PGVector cosine distance search
        if (geminiClient.isConfigured()) {
            try {
                float[] queryVector = geminiClient.generateEmbedding(query);
                if (queryVector != null && queryVector.length == 3072) {
                    String vectorString = toVectorString(queryVector);

                    List<ChunkSearchResult> searchResults;
                    if (fileId != null) {
                        searchResults = chunkRepository.searchSimilarByFileNative(
                                tenantId, fileId, vectorString, minSimilarity, topK);
                    } else {
                        searchResults = chunkRepository.searchSimilarNative(
                                tenantId, vectorString, minSimilarity, topK);
                    }

                    if (searchResults != null && !searchResults.isEmpty()) {
                        log.debug("PGVector native similarity search returned {} results for tenant {}",
                                searchResults.size(), tenantId);
                        return searchResults.stream().map(this::mapToScoredChunk).toList();
                    }
                }
            } catch (Exception e) {
                log.warn("PGVector native search encountered an exception, attempting lexical fallback: {}", e.getMessage());
            }
        }

        // 2. Fallback: lexical / keyword overlap scoring if embeddings unavailable or offline
        List<DocumentChunk> allChunks;
        if (fileId != null) {
            allChunks = chunkRepository.findByTenantIdAndFileId(tenantId, fileId);
        } else {
            allChunks = chunkRepository.findByTenantIdWithFile(tenantId);
        }

        return lexicalSearch(allChunks, query, topK);
    }

    /**
     * Checks if PGVector native vector storage and extension are operational in PostgreSQL.
     */
    @Transactional(readOnly = true)
    public boolean isPgvectorOperational() {
        try {
            return chunkRepository.isPgvectorColumnActive();
        } catch (Exception e) {
            log.warn("PGVector operational check failed: {}", e.getMessage());
            return false;
        }
    }

    /**
     * Formats a float array into PostgreSQL vector syntax: "[x1,x2,...,xn]".
     */
    public static String toVectorString(float[] vector) {
        if (vector == null) return null;
        StringBuilder sb = new StringBuilder(vector.length * 9 + 2);
        sb.append('[');
        for (int i = 0; i < vector.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(vector[i]);
        }
        sb.append(']');
        return sb.toString();
    }

    private ScoredChunk mapToScoredChunk(ChunkSearchResult result) {
        FileRecord fileRecord = FileRecord.builder()
                .id(result.getFileId())
                .originalFilename(result.getOriginalFilename())
                .build();

        DocumentChunk chunk = DocumentChunk.builder()
                .id(result.getId())
                .file(fileRecord)
                .chunkIndex(result.getChunkIndex())
                .content(result.getContent())
                .tokenCount(result.getTokenCount())
                .build();

        return new ScoredChunk(chunk, result.getSimilarity());
    }

    private List<ScoredChunk> lexicalSearch(List<DocumentChunk> chunks, String query, int topK) {
        if (chunks.isEmpty() || query == null || query.isBlank()) {
            return List.of();
        }

        String[] queryWords = query.toLowerCase().replaceAll("[^a-z0-9 ]", " ").split("\\s+");
        Set<String> keywords = new HashSet<>();
        for (String w : queryWords) {
            if (w.length() > 2) {
                keywords.add(w);
            }
        }

        List<ScoredChunk> results = new ArrayList<>();
        for (DocumentChunk chunk : chunks) {
            String lowerContent = chunk.getContent().toLowerCase();
            int matches = 0;
            for (String kw : keywords) {
                if (lowerContent.contains(kw)) {
                    matches++;
                }
            }
            if (matches > 0) {
                double score = (double) matches / (double) Math.max(1, keywords.size());
                results.add(new ScoredChunk(chunk, score));
            }
        }

        results.sort((a, b) -> Double.compare(b.getScore(), a.getScore()));
        return results.stream().limit(topK).toList();
    }
}
