package com.cloudvault.user.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.user.dto.ChangePasswordRequest;
import com.cloudvault.user.dto.UserDto;
import com.cloudvault.user.dto.UserProfileUpdateRequest;
import com.cloudvault.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/user")
@RequiredArgsConstructor
@Tag(name = "User Profile", description = "Personal account management, profile updates, and credentials")
public class UserController {

    private final UserService userService;

    @GetMapping("/profile")
    @Operation(summary = "Get current authenticated user profile")
    public ResponseEntity<ApiResponse<UserDto>> getProfile(@CurrentUser UserPrincipal principal) {
        var user = userService.getUserById(principal.getUserId());
        UserDto dto = UserDto.from(user, principal.getRole(), principal.getTenantId(), principal.getTenantName());
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @PutMapping("/profile")
    @Operation(summary = "Update authenticated user personal profile name")
    public ResponseEntity<ApiResponse<UserDto>> updateProfile(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody UserProfileUpdateRequest request) {
        UserDto updated = userService.updateProfile(principal.getUserId(), principal.getTenantId(), request);
        return ResponseEntity.ok(ApiResponse.success("Profile updated successfully", updated));
    }

    @PutMapping("/password")
    @Operation(summary = "Change authenticated user password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(principal.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.success("Password changed successfully", null));
    }
}
