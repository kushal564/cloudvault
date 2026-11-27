package com.cloudvault.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiStatusResponse {
    private boolean configured;
    private String provider;
    private String chatModel;
    private String embeddingModel;
    private String model;
    private Integer vectorDimension;
    private Long indexedDocumentsCount;
    private long indexedChunksCount;
    private String vectorDatabase;
    private String storageType;
    private String searchMethod;
    private boolean pgvectorOperational;
    private String message;
}
