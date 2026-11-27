package com.cloudvault.auth.service;

import com.cloudvault.auth.dto.AuthResponse;
import com.cloudvault.auth.dto.LoginRequest;
import com.cloudvault.auth.dto.RefreshTokenRequest;
import com.cloudvault.auth.dto.RegisterRequest;
import com.cloudvault.auth.security.JwtService;
import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.exception.UnauthorizedException;
import com.cloudvault.tenant.dto.TenantDto;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.user.dto.UserDto;
import com.cloudvault.user.entity.MemberStatus;
import com.cloudvault.user.entity.Role;
import com.cloudvault.user.entity.TenantMember;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.repository.TenantMemberRepository;
import com.cloudvault.user.repository.UserRepository;
import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.cloudvault.tenant.entity.SubscriptionPlan;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final TenantMemberRepository tenantMemberRepository;
    private final TenantService tenantService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.getEmail().toLowerCase().trim();
        if (userRepository.existsByEmail(email)) {
            throw new ApiException("An account with email " + email + " already exists");
        }

        // 1. Public registrations always start on the FREE plan.
// Subscription upgrades must happen through a trusted billing workflow.
        Tenant tenant = tenantService.createTenant(
                request.getCompanyName(),
                SubscriptionPlan.FREE
        );

        // 2. Create User
        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName().trim())
                .build();
        user = userRepository.save(user);

        // 3. Make user the ADMIN of the new tenant
        TenantMember membership = TenantMember.builder()
                .tenant(tenant)
                .user(user)
                .role(Role.ADMIN)
                .build();
        tenantMemberRepository.save(membership);

        log.info("Registered user: {} as ADMIN of tenant: {}", user.getEmail(), tenant.getName());

        // 4. Generate JWT tokens
        String accessToken = jwtService.generateAccessToken(
                user.getId(), user.getEmail(), tenant.getId(), tenant.getName(), Role.ADMIN);
        String refreshToken = jwtService.generateRefreshToken(
                user.getId(), user.getEmail(), tenant.getId());

        UserDto userDto = UserDto.from(user, Role.ADMIN, tenant.getId(), tenant.getName());
        TenantDto tenantDto = java.util.Optional.ofNullable(tenantService.toTenantDto(tenant))
                .orElseGet(() -> TenantDto.from(tenant));

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .user(userDto)
                .tenant(tenantDto)
                .build();
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.getEmail().toLowerCase().trim();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password");
        }

        List<TenantMember> memberships = tenantMemberRepository.findByUserIdWithTenant(user.getId());
        if (memberships.isEmpty()) {
            throw new UnauthorizedException("User does not belong to any tenant");
        }

        // Use primary / first membership
        TenantMember primaryMembership = memberships.getFirst();
        if (primaryMembership.getStatus() == MemberStatus.SUSPENDED) {
            throw new UnauthorizedException("Your access to organization '" + primaryMembership.getTenant().getName() + "' has been suspended. Please contact your administrator.");
        }
        Tenant tenant = primaryMembership.getTenant();
        Role role = primaryMembership.getRole();

        String accessToken = jwtService.generateAccessToken(
                user.getId(), user.getEmail(), tenant.getId(), tenant.getName(), role);
        String refreshToken = jwtService.generateRefreshToken(
                user.getId(), user.getEmail(), tenant.getId());

        UserDto userDto = UserDto.from(user, role, tenant.getId(), tenant.getName());
        TenantDto tenantDto = java.util.Optional.ofNullable(tenantService.toTenantDto(tenant))
                .orElseGet(() -> TenantDto.from(tenant));

        log.info("Logged in user: {} for tenant: {}", user.getEmail(), tenant.getName());

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .user(userDto)
                .tenant(tenantDto)
                .build();
    }

    @Transactional(readOnly = true)
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        String refreshToken = request.getRefreshToken();
        if (!jwtService.validateToken(refreshToken)) {
            throw new UnauthorizedException("Invalid or expired refresh token");
        }

        Claims claims = jwtService.parseClaims(refreshToken);
        UUID userId = UUID.fromString(claims.get("userId", String.class));
        UUID tenantId = UUID.fromString(claims.get("tenantId", String.class));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        TenantMember membership = tenantMemberRepository.findByTenantIdAndUserId(tenantId, userId)
                .orElseThrow(() -> new UnauthorizedException("User no longer member of tenant"));

        if (membership.getStatus() == MemberStatus.SUSPENDED) {
            throw new UnauthorizedException("Your access to organization '" + membership.getTenant().getName() + "' has been suspended.");
        }

        Tenant tenant = membership.getTenant();
        Role role = membership.getRole();

        String newAccessToken = jwtService.generateAccessToken(
                user.getId(), user.getEmail(), tenant.getId(), tenant.getName(), role);
        String newRefreshToken = jwtService.generateRefreshToken(
                user.getId(), user.getEmail(), tenant.getId());

        return AuthResponse.builder()
                .accessToken(newAccessToken)
                .refreshToken(newRefreshToken)
                .user(UserDto.from(user, role, tenant.getId(), tenant.getName()))
                .tenant(java.util.Optional.ofNullable(tenantService.toTenantDto(tenant))
                        .orElseGet(() -> TenantDto.from(tenant)))
                .build();
    }
}
