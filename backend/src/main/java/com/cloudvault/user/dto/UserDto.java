package com.cloudvault.user.dto;

import com.cloudvault.user.entity.Role;
import com.cloudvault.user.entity.User;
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
public class UserDto {
    private UUID id;
    private String email;
    private String fullName;
    private Role role;
    private UUID tenantId;
    private String tenantName;
    private Instant createdAt;

    public static UserDto from(User user, Role role, UUID tenantId, String tenantName) {
        return UserDto.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(role)
                .tenantId(tenantId)
                .tenantName(tenantName)
                .createdAt(user.getCreatedAt())
                .build();
    }
}
