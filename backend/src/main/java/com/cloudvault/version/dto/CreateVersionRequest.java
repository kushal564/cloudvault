package com.cloudvault.version.dto;

import com.cloudvault.storage.dto.PresignedUrlResponse;
import jakarta.validation.constraints.Min;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateVersionRequest {

    @Min(value = 1, message = "File size must be greater than 0")
    private long fileSize;

    private String contentType;

    private String checksum;
}
