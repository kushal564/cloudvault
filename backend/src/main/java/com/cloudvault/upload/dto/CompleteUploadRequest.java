package com.cloudvault.upload.dto;

import com.cloudvault.storage.dto.CompletedPartDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CompleteUploadRequest {
    private List<CompletedPartDto> parts; // Required for multipart uploads
    private String checksum; // Actual computed SHA-256
}
