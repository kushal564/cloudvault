package com.cloudvault.user.service;

import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.exception.UnauthorizedException;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.repository.TenantRepository;
import com.cloudvault.user.dto.*;
import com.cloudvault.user.entity.MemberStatus;
import com.cloudvault.user.entity.Role;
import com.cloudvault.user.entity.TenantMember;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.repository.TenantMemberRepository;
import com.cloudvault.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UserRepository userRepository;
    private final TenantMemberRepository tenantMemberRepository;
    private final TenantRepository tenantRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public User getUserById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
    }

    @Transactional(readOnly = true)
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(email.toLowerCase().trim());
    }

    @Transactional
    public TenantMember addMemberToTenant(Tenant tenant, User user, Role role) {
        TenantMember member = TenantMember.builder()
                .tenant(tenant)
                .user(user)
                .role(role != null ? role : Role.EMPLOYEE)
                .status(MemberStatus.ACTIVE)
                .build();
        return tenantMemberRepository.save(member);
    }

    @Transactional(readOnly = true)
    public Optional<TenantMember> getMembership(UUID tenantId, UUID userId) {
        return tenantMemberRepository.findByTenantIdAndUserId(tenantId, userId);
    }

    @Transactional(readOnly = true)
    public List<TenantMember> getUserMemberships(UUID userId) {
        return tenantMemberRepository.findByUserIdWithTenant(userId);
    }

    @Transactional
    public UserDto updateProfile(UUID userId, UUID tenantId, UserProfileUpdateRequest request) {
        User user = getUserById(userId);
        user.setFullName(request.getFullName().trim());
        user = userRepository.save(user);

        TenantMember membership = tenantMemberRepository.findByTenantIdAndUserId(tenantId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Membership not found"));

        return UserDto.from(user, membership.getRole(), tenantId, membership.getTenant().getName());
    }

    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        User user = getUserById(userId);

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new UnauthorizedException("Current password does not match");
        }

        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new ApiException("New password cannot be the same as the current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        log.info("Password successfully updated for user: {}", user.getEmail());
    }

    // ============================================================
    // Tenant User & Access Management (Admin only)
    // ============================================================

    @Transactional(readOnly = true)
    public List<TenantUserDto> listTenantUsers(UUID tenantId) {
        List<TenantMember> members = tenantMemberRepository.findByTenantIdWithUser(tenantId);
        return members.stream().map(m -> TenantUserDto.builder()
                .membershipId(m.getId())
                .userId(m.getUser().getId())
                .email(m.getUser().getEmail())
                .fullName(m.getUser().getFullName())
                .role(m.getRole())
                .status(m.getStatus())
                .joinedAt(m.getCreatedAt())
                .build()
        ).toList();
    }

    @Transactional
    public TenantUserDto inviteUser(UUID tenantId, InviteUserRequest request) {
        String email = request.getEmail().toLowerCase().trim();

        // Check if already in this tenant
        Optional<TenantMember> existingMember = tenantMemberRepository.findByTenantIdAndUserEmail(tenantId, email);
        if (existingMember.isPresent()) {
            throw new ApiException("User " + email + " is already a member of this organization");
        }

        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found: " + tenantId));

        // Find or create global user
        User user = userRepository.findByEmail(email).orElseGet(() -> {
            String tempPassword = (request.getTemporaryPassword() != null && !request.getTemporaryPassword().isBlank())
                    ? request.getTemporaryPassword()
                    : UUID.randomUUID().toString().substring(0, 12) + "A1!";
            User newUser = User.builder()
                    .email(email)
                    .fullName(request.getFullName().trim())
                    .passwordHash(passwordEncoder.encode(tempPassword))
                    .build();
            return userRepository.save(newUser);
        });

        Role assignedRole = request.getRole() != null ? request.getRole() : Role.EMPLOYEE;
        TenantMember member = TenantMember.builder()
                .tenant(tenant)
                .user(user)
                .role(assignedRole)
                .status(MemberStatus.ACTIVE)
                .build();
        member = tenantMemberRepository.save(member);

        log.info("Invited/added user: {} to tenant: {} with role: {}", email, tenant.getName(), assignedRole);

        return TenantUserDto.builder()
                .membershipId(member.getId())
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(member.getRole())
                .status(member.getStatus())
                .joinedAt(member.getCreatedAt())
                .build();
    }

    @Transactional
    public TenantUserDto updateUserRole(UUID tenantId, UUID targetUserId, Role newRole, UUID currentAdminUserId) {
        TenantMember member = tenantMemberRepository.findByTenantIdAndUserId(tenantId, targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User is not a member of this organization"));

        // Safeguard: Prevent admin from demoting themselves if they are the last admin
        if (targetUserId.equals(currentAdminUserId) && member.getRole() == Role.ADMIN && newRole != Role.ADMIN) {
            long adminCount = tenantMemberRepository.countByTenantIdAndRole(tenantId, Role.ADMIN);
            if (adminCount <= 1) {
                throw new ApiException("Cannot demote the sole administrator of the organization");
            }
        }

        member.setRole(newRole);
        member = tenantMemberRepository.save(member);
        log.info("Updated role for user: {} to: {} in tenant: {}", member.getUser().getEmail(), newRole, tenantId);

        return TenantUserDto.builder()
                .membershipId(member.getId())
                .userId(member.getUser().getId())
                .email(member.getUser().getEmail())
                .fullName(member.getUser().getFullName())
                .role(member.getRole())
                .status(member.getStatus())
                .joinedAt(member.getCreatedAt())
                .build();
    }

    @Transactional
    public TenantUserDto updateUserStatus(UUID tenantId, UUID targetUserId, MemberStatus newStatus, UUID currentAdminUserId) {
        TenantMember member = tenantMemberRepository.findByTenantIdAndUserId(tenantId, targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User is not a member of this organization"));

        // Safeguard: Prevent admin from suspending themselves if they are the sole admin
        if (targetUserId.equals(currentAdminUserId) && member.getRole() == Role.ADMIN && newStatus == MemberStatus.SUSPENDED) {
            long adminCount = tenantMemberRepository.countByTenantIdAndRole(tenantId, Role.ADMIN);
            if (adminCount <= 1) {
                throw new ApiException("Cannot suspend the sole administrator of the organization");
            }
        }

        member.setStatus(newStatus);
        member = tenantMemberRepository.save(member);
        log.info("Updated status for user: {} to: {} in tenant: {}", member.getUser().getEmail(), newStatus, tenantId);

        return TenantUserDto.builder()
                .membershipId(member.getId())
                .userId(member.getUser().getId())
                .email(member.getUser().getEmail())
                .fullName(member.getUser().getFullName())
                .role(member.getRole())
                .status(member.getStatus())
                .joinedAt(member.getCreatedAt())
                .build();
    }

    @Transactional
    public void removeUserFromTenant(UUID tenantId, UUID targetUserId, UUID currentAdminUserId) {
        TenantMember member = tenantMemberRepository.findByTenantIdAndUserId(tenantId, targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User is not a member of this organization"));

        // Safeguard: Prevent admin from removing themselves if they are the sole admin
        if (targetUserId.equals(currentAdminUserId) && member.getRole() == Role.ADMIN) {
            long adminCount = tenantMemberRepository.countByTenantIdAndRole(tenantId, Role.ADMIN);
            if (adminCount <= 1) {
                throw new ApiException("Cannot remove the sole administrator of the organization");
            }
        }

        tenantMemberRepository.delete(member);
        log.info("Removed user: {} from tenant: {}", member.getUser().getEmail(), tenantId);
    }
}
