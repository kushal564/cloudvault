package com.cloudvault.user.dto;

import com.cloudvault.user.entity.MemberStatus;
import com.cloudvault.user.entity.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TenantUserDto {
    private UUID membershipId;
    private UUID userId;
    private String email;
    private String fullName;
    private Role role;
    private MemberStatus status;
    private Instant joinedAt;
}
