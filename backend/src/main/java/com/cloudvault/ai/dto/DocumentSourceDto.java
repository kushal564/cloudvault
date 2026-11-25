package com.cloudvault.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentSourceDto {
    private UUID fileId;
    private String filename;
    private int chunkIndex;
    private String snippet;
    private double score;
}
