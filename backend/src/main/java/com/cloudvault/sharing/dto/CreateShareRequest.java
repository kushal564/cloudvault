package com.cloudvault.sharing.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateShareRequest {

    @NotNull(message = "Expiration time is required")
    @Future(message = "Expiration time must be in the future")
    private Instant expiresAt;

    @Builder.Default
    private boolean allowDownload = true;

    private String password; // Optional password protection
}
