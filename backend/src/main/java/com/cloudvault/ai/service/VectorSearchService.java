package com.cloudvault.ai.service;

import com.cloudvault.ai.entity.DocumentChunk;
import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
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
    private final OpenAiClient openAiClient;
    private final ObjectMapper objectMapper;

    @Data
    @Builder
    @AllArgsConstructor
    public static class ScoredChunk {
        private DocumentChunk chunk;
        private double score;
    }

    @Transactional(readOnly = true)
    public List<ScoredChunk> searchSimilarChunks(UUID tenantId, UUID fileId, String query, int topK) {
        List<DocumentChunk> allChunks;
        if (fileId != null) {
            allChunks = chunkRepository.findByTenantIdAndFileId(tenantId, fileId);
        } else {
            allChunks = chunkRepository.findByTenantIdWithFile(tenantId);
        }

        if (allChunks.isEmpty()) {
            return List.of();
        }

        // 1. If OpenAI embedding is available, perform cosine similarity
        if (openAiClient.isConfigured()) {
            float[] queryVector = openAiClient.generateEmbedding(query);
            if (queryVector != null) {
                List<ScoredChunk> scoredList = new ArrayList<>();
                for (DocumentChunk chunk : allChunks) {
                    if (chunk.getEmbeddingVector() != null && !chunk.getEmbeddingVector().isBlank()) {
                        try {
                            float[] chunkVector = parseVector(chunk.getEmbeddingVector());
                            if (chunkVector != null && chunkVector.length == queryVector.length) {
                                double similarity = cosineSimilarity(queryVector, chunkVector);
                                scoredList.add(new ScoredChunk(chunk, similarity));
                            }
                        } catch (Exception ignored) {}
                    }
                }

                if (!scoredList.isEmpty()) {
                    scoredList.sort((a, b) -> Double.compare(b.getScore(), a.getScore()));
                    return scoredList.stream().limit(topK).toList();
                }
            }
        }

        // 2. Fallback: lexical / keyword overlap scoring
        return lexicalSearch(allChunks, query, topK);
    }

    private List<ScoredChunk> lexicalSearch(List<DocumentChunk> chunks, String query, int topK) {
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

    private double cosineSimilarity(float[] vecA, float[] vecB) {
        double dotProduct = 0.0;
        double normA = 0.0;
        double normB = 0.0;
        for (int i = 0; i < vecA.length; i++) {
            dotProduct += vecA[i] * vecB[i];
            normA += vecA[i] * vecA[i];
            normB += vecB[i] * vecB[i];
        }
        if (normA == 0.0 || normB == 0.0) return 0.0;
        return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    private float[] parseVector(String json) {
        try {
            List<Double> list = objectMapper.readValue(json, new TypeReference<List<Double>>() {});
            float[] arr = new float[list.size()];
            for (int i = 0; i < list.size(); i++) {
                arr[i] = list.get(i).floatValue();
            }
            return arr;
        } catch (Exception e) {
            return null;
        }
    }
}
