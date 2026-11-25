package com.cloudvault.upload.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UploadPartUrlResponse {
    private UUID sessionId;
    private int partNumber;
    private String uploadUrl;
    private long partSize;
}
