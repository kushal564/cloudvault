package com.cloudvault.auth.service;

import com.cloudvault.auth.dto.AuthResponse;
import com.cloudvault.auth.dto.LoginRequest;
import com.cloudvault.auth.dto.RegisterRequest;
import com.cloudvault.auth.security.JwtService;
import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.UnauthorizedException;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.user.entity.MemberStatus;
import com.cloudvault.user.entity.Role;
import com.cloudvault.user.entity.TenantMember;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.repository.TenantMemberRepository;
import com.cloudvault.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private TenantMemberRepository tenantMemberRepository;
    @Mock
    private TenantService tenantService;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthService authService;

    private UUID tenantId;
    private UUID userId;
    private Tenant testTenant;
    private User testUser;
    private TenantMember testMember;

    @BeforeEach
    void setUp() {
        tenantId = UUID.randomUUID();
        userId = UUID.randomUUID();

        testTenant = Tenant.builder()
                .id(tenantId)
                .name("Stark Industries")
                .slug("stark-industries")
                .plan(SubscriptionPlan.FREE)
                .build();

        testUser = User.builder()
                .id(userId)
                .email("tony@stark.com")
                .fullName("Tony Stark")
                .passwordHash("hashed_secret")
                .build();

        testMember = TenantMember.builder()
                .id(UUID.randomUUID())
                .tenant(testTenant)
                .user(testUser)
                .role(Role.ADMIN)
                .status(MemberStatus.ACTIVE)
                .build();
    }

    @Test
    @DisplayName("Register creates new tenant on FREE plan and assigns ADMIN role")
    void testRegister_Success() {
        RegisterRequest request = RegisterRequest.builder()
                .companyName("Stark Industries")
                .fullName("Tony Stark")
                .email("tony@stark.com")
                .password("supersecret123")
                .build();

        when(userRepository.existsByEmail("tony@stark.com")).thenReturn(false);
        when(passwordEncoder.encode("supersecret123")).thenReturn("hashed_secret");
        when(tenantService.createTenant("Stark Industries", SubscriptionPlan.FREE)).thenReturn(testTenant);
        when(userRepository.save(any(User.class))).thenReturn(testUser);
        when(jwtService.generateAccessToken(eq(userId), eq("tony@stark.com"), eq(tenantId), eq("Stark Industries"), eq(Role.ADMIN)))
                .thenReturn("mock_access_token");
        when(jwtService.generateRefreshToken(eq(userId), eq("tony@stark.com"), eq(tenantId)))
                .thenReturn("mock_refresh_token");

        AuthResponse response = authService.register(request);

        assertNotNull(response);
        assertEquals("mock_access_token", response.getAccessToken());
        assertEquals("mock_refresh_token", response.getRefreshToken());
        assertEquals("tony@stark.com", response.getUser().getEmail());
        assertEquals("Stark Industries", response.getTenant().getName());
        assertEquals(Role.ADMIN, response.getUser().getRole());
        assertEquals(SubscriptionPlan.FREE, response.getTenant().getPlan());
        assertEquals(1_000_000_000L, response.getTenant().getPlan().getMaxStorageBytes());
        assertEquals(1000, response.getTenant().getPlan().getMaxFiles());

        // Verify membership creation
        verify(tenantMemberRepository, times(1)).save(argThat(member ->
                member.getRole() == Role.ADMIN && member.getTenant().getId().equals(tenantId)
        ));
    }

    @Test
    @DisplayName("Register rejects duplicate email registration")
    void testRegister_DuplicateEmail_ThrowsApiException() {
        RegisterRequest request = RegisterRequest.builder()
                .companyName("Stark Industries")
                .fullName("Tony Stark")
                .email("tony@stark.com")
                .password("supersecret123")
                .build();

        when(userRepository.existsByEmail("tony@stark.com")).thenReturn(true);

        assertThrows(ApiException.class, () -> authService.register(request));

        verify(tenantService, never()).createTenant(any(), any());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("Login succeeds with valid credentials and returns tokens")
    void testLogin_Success() {
        LoginRequest request = LoginRequest.builder()
                .email("tony@stark.com")
                .password("supersecret123")
                .build();

        when(userRepository.findByEmail("tony@stark.com")).thenReturn(Optional.of(testUser));
        when(passwordEncoder.matches("supersecret123", "hashed_secret")).thenReturn(true);
        when(tenantMemberRepository.findByUserIdWithTenant(userId)).thenReturn(List.of(testMember));
        when(jwtService.generateAccessToken(eq(userId), eq("tony@stark.com"), eq(tenantId), eq("Stark Industries"), eq(Role.ADMIN)))
                .thenReturn("mock_access_token");
        when(jwtService.generateRefreshToken(eq(userId), eq("tony@stark.com"), eq(tenantId)))
                .thenReturn("mock_refresh_token");

        AuthResponse response = authService.login(request);

        assertNotNull(response);
        assertEquals("mock_access_token", response.getAccessToken());
        assertEquals("Stark Industries", response.getTenant().getName());
        assertEquals(Role.ADMIN, response.getUser().getRole());
    }

    @Test
    @DisplayName("Login fails with invalid password")
    void testLogin_InvalidPassword_ThrowsUnauthorized() {
        LoginRequest request = LoginRequest.builder()
                .email("tony@stark.com")
                .password("wrongpassword")
                .build();

        when(userRepository.findByEmail("tony@stark.com")).thenReturn(Optional.of(testUser));
        when(passwordEncoder.matches("wrongpassword", "hashed_secret")).thenReturn(false);

        assertThrows(UnauthorizedException.class, () -> authService.login(request));

        verify(jwtService, never()).generateAccessToken(any(), any(), any(), any(), any());
    }
}
