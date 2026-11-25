package com.cloudvault.auth.controller;

import com.cloudvault.auth.dto.AuthResponse;
import com.cloudvault.auth.dto.LoginRequest;
import com.cloudvault.auth.dto.RefreshTokenRequest;
import com.cloudvault.auth.dto.RegisterRequest;
import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.auth.service.AuthService;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.quota.entity.StorageQuota;
import com.cloudvault.quota.repository.StorageQuotaRepository;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.user.dto.UserDto;
import com.cloudvault.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "User registration, authentication and session management")
public class AuthController {

    private final AuthService authService;
    private final UserService userService;
    private final TenantService tenantService;
    private final StorageQuotaRepository storageQuotaRepository;

    @PostMapping("/register")
    @Operation(summary = "Register new organization tenant and admin account")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Account and organization successfully created", response));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate user with email and password")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.success("Authentication successful", response));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Refresh access token using refresh token")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        AuthResponse response = authService.refreshToken(request);
        return ResponseEntity.ok(ApiResponse.success("Token refreshed", response));
    }

    @PostMapping("/logout")
    @Operation(summary = "Logout user (client destroys token)")
    public ResponseEntity<ApiResponse<Void>> logout() {
        return ResponseEntity.ok(ApiResponse.success("Logged out successfully", null));
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile and tenant details")
    public ResponseEntity<ApiResponse<AuthResponse>> getCurrentUser(@CurrentUser UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        var user = userService.getUserById(principal.getUserId());
        var tenant = tenantService.getTenant(principal.getTenantId());
        StorageQuota quota = storageQuotaRepository.findByTenantId(principal.getTenantId()).orElse(null);

        AuthResponse authResponse = AuthResponse.builder()
                .user(UserDto.from(user, principal.getRole(), tenant.getId(), tenant.getName()))
                .tenant(com.cloudvault.tenant.dto.TenantDto.from(tenant, quota))
                .build();
        return ResponseEntity.ok(ApiResponse.success(authResponse));
    }
}
