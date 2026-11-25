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
    private String chatModel;
    private String embeddingModel;
    private long indexedChunksCount;
    private String message;
}
