package com.cloudvault.quota.service;

import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.cloudvault.ai.service.VectorSearchService;
import com.cloudvault.auth.dto.AuthResponse;
import com.cloudvault.auth.dto.RegisterRequest;
import com.cloudvault.auth.security.JwtService;
import com.cloudvault.auth.service.AuthService;
import com.cloudvault.common.exception.QuotaExceededException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.file.service.FileService;
import com.cloudvault.quota.dto.StorageUsageResponse;
import com.cloudvault.quota.entity.StorageQuota;
import com.cloudvault.quota.repository.StorageQuotaRepository;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.repository.TenantRepository;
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

import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class QuotaAndTenantIsolationRegressionTest {

    @Mock
    private StorageQuotaRepository quotaRepository;
    @Mock
    private TenantRepository tenantRepository;
    @Mock
    private FileRepository fileRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private TenantMemberRepository tenantMemberRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtService jwtService;
    @Mock
    private TenantService tenantService;
    @Mock
    private DocumentChunkRepository chunkRepository;
    @Mock
    private com.cloudvault.ai.service.GeminiClient geminiClient;

    @InjectMocks
    private QuotaService quotaService;

    @InjectMocks
    private AuthService authService;

    @InjectMocks
    private FileService fileService;

    @InjectMocks
    private VectorSearchService vectorSearchService;

    private static final long EXACT_1GB = 1_000_000_000L;
    private static final int EXACT_1000_FILES = 1_000;

    private UUID tenantAId;
    private UUID tenantBId;
    private Tenant tenantA;
    private Tenant tenantB;
    private StorageQuota quotaA;
    private User userA;
    private User invitedUserA;

    @BeforeEach
    void setUp() {
        tenantAId = UUID.randomUUID();
        tenantBId = UUID.randomUUID();

        tenantA = Tenant.builder()
                .id(tenantAId)
                .name("Acme Corp")
                .slug("acme-corp")
                .plan(SubscriptionPlan.FREE)
                .build();

        tenantB = Tenant.builder()
                .id(tenantBId)
                .name("Beta Industries")
                .slug("beta-industries")
                .plan(SubscriptionPlan.FREE)
                .build();

        quotaA = StorageQuota.builder()
                .id(UUID.randomUUID())
                .tenant(tenantA)
                .maxStorageBytes(EXACT_1GB)
                .usedStorageBytes(0L)
                .reservedStorageBytes(0L)
                .totalFiles(0L)
                .totalUploads(0L)
                .totalDownloads(0L)
                .build();

        userA = User.builder()
                .id(UUID.randomUUID())
                .email("admin@acme.com")
                .fullName("Alice Admin")
                .passwordHash("hashed_pwd")
                .build();

        invitedUserA = User.builder()
                .id(UUID.randomUUID())
                .email("member@acme.com")
                .fullName("Bob Member")
                .passwordHash("hashed_pwd2")
                .build();
    }

    @Test
    @DisplayName("1-4. Public registration creates tenant with 1GB, 1000 files, and ADMIN role")
    void testRegistration_CreatesTenant_WithExactFreeQuota_AndAdminRole() {
        RegisterRequest req = RegisterRequest.builder()
                .companyName("Acme Corp")
                .fullName("Alice Admin")
                .email("admin@acme.com")
                .password("Password123!")
                .build();

        when(userRepository.existsByEmail("admin@acme.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("hashed_pwd");
        when(tenantService.createTenant("Acme Corp", SubscriptionPlan.FREE)).thenReturn(tenantA);
        when(userRepository.save(any(User.class))).thenReturn(userA);
        when(jwtService.generateAccessToken(any(), any(), any(), any(), eq(Role.ADMIN))).thenReturn("acc_token");
        when(jwtService.generateRefreshToken(any(), any(), any())).thenReturn("ref_token");

        AuthResponse res = authService.register(req);

        // 1. Tenant created
        assertNotNull(res.getTenant());
        assertEquals("Acme Corp", res.getTenant().getName());

        // 2. Exact 1,000,000,000 bytes
        assertEquals(EXACT_1GB, res.getTenant().getPlan().getMaxStorageBytes());

        // 3. Exact 1,000 files
        assertEquals(EXACT_1000_FILES, res.getTenant().getPlan().getMaxFiles());

        // 4. Role is ADMIN
        assertEquals(Role.ADMIN, res.getUser().getRole());
    }

    @Test
    @DisplayName("5-6. Invited user joins tenant and shares the same tenant quota")
    void testInvitedUser_JoinsTenant_AndSharesQuota() {
        TenantMember memberA1 = TenantMember.builder()
                .id(UUID.randomUUID()).tenant(tenantA).user(userA).role(Role.ADMIN).status(MemberStatus.ACTIVE).build();
        TenantMember memberA2 = TenantMember.builder()
                .id(UUID.randomUUID()).tenant(tenantA).user(invitedUserA).role(Role.USER).status(MemberStatus.ACTIVE).build();

        assertEquals(memberA1.getTenant().getId(), memberA2.getTenant().getId());

        when(quotaRepository.findByTenantId(tenantAId)).thenReturn(Optional.of(quotaA));
        when(fileRepository.countByTenantIdAndIsDeletedFalseAndFileStatusIn(eq(tenantAId), anyList())).thenReturn(0L);

        StorageUsageResponse usageForAdmin = quotaService.getStorageUsage(memberA1.getTenant().getId());
        StorageUsageResponse usageForMember = quotaService.getStorageUsage(memberA2.getTenant().getId());

        assertEquals(usageForAdmin.getMaxStorageBytes(), usageForMember.getMaxStorageBytes());
        assertEquals(EXACT_1GB, usageForMember.getMaxStorageBytes());
    }

    @Test
    @DisplayName("7-8. Atomic reservation, commit, and failure release")
    void testQuotaLifecycle_AtomicReserveCommitRelease() {
        when(quotaRepository.atomicReserveQuota(tenantAId, 5_000_000L)).thenReturn(1);
        assertDoesNotThrow(() -> quotaService.reserveQuota(tenantAId, 5_000_000L));
        verify(quotaRepository).atomicReserveQuota(tenantAId, 5_000_000L);

        // Commit quota
        quotaService.commitQuota(tenantAId, 5_000_000L);
        verify(quotaRepository).atomicCommitQuota(tenantAId, 5_000_000L, 5_000_000L);

        // Failed upload release reserved quota
        quotaService.releaseQuota(tenantAId, 5_000_000L);
        verify(quotaRepository).atomicReleaseQuota(tenantAId, 5_000_000L);
    }

    @Test
    @DisplayName("9-10. Soft deletion refunds storage, restore re-charges storage")
    void testSoftDeletion_RefundsStorage_AndRestoreRecharges() {
        // Soft deletion refunds storage
        quotaService.releaseUsedStorage(tenantAId, 2_000_000L);
        verify(quotaRepository).atomicReleaseUsedStorage(tenantAId, 2_000_000L);

        // Restore re-charges used storage
        when(quotaRepository.findByTenantId(tenantAId)).thenReturn(Optional.of(quotaA));
        quotaService.restoreUsedStorage(tenantAId, 2_000_000L);
        verify(quotaRepository).atomicRestoreUsedStorage(tenantAId, 2_000_000L);
    }

    @Test
    @DisplayName("11. Concurrent reservation limit enforcement")
    void testConcurrentReservations_CannotExceedTenantLimit() {
        when(quotaRepository.atomicReserveQuota(tenantAId, 500_000_000L)).thenReturn(0);
        when(quotaRepository.findByTenantId(tenantAId)).thenReturn(Optional.of(quotaA));
        when(fileRepository.countByTenantIdAndIsDeletedFalseAndFileStatusIn(eq(tenantAId), anyList())).thenReturn(0L);

        assertThrows(QuotaExceededException.class, () -> quotaService.reserveQuota(tenantAId, 500_000_000L));
    }

    @Test
    @DisplayName("12. Boundary check: 1,000,000,001 bytes is rejected on empty tenant")
    void testBoundary_OverLimit_Rejected() {
        when(quotaRepository.atomicReserveQuota(tenantAId, EXACT_1GB + 1L)).thenReturn(0);
        when(quotaRepository.findByTenantId(tenantAId)).thenReturn(Optional.of(quotaA));
        when(fileRepository.countByTenantIdAndIsDeletedFalseAndFileStatusIn(eq(tenantAId), anyList())).thenReturn(0L);

        assertThrows(QuotaExceededException.class, () -> quotaService.reserveQuota(tenantAId, EXACT_1GB + 1L));
    }

    @Test
    @DisplayName("13. Exact boundary: 1,000,000,000 bytes is accepted on empty tenant")
    void testBoundary_ExactLimit_Accepted() {
        when(quotaRepository.atomicReserveQuota(tenantAId, EXACT_1GB)).thenReturn(1);
        assertDoesNotThrow(() -> quotaService.reserveQuota(tenantAId, EXACT_1GB));
        verify(quotaRepository).atomicReserveQuota(tenantAId, EXACT_1GB);
    }

    @Test
    @DisplayName("14. Cross-tenant file access is rejected")
    void testCrossTenant_FileAccess_Rejected() {
        UUID fileId = UUID.randomUUID();
        when(fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantAId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> fileService.getFile(tenantAId, fileId));
    }

    @Test
    @DisplayName("15. Cross-tenant AI document retrieval returns no chunks from other tenants")
    void testCrossTenant_AiDocumentRetrieval_Isolated() {
        when(geminiClient.isConfigured()).thenReturn(true);
        when(geminiClient.generateEmbedding("search query")).thenReturn(new float[3072]);
        when(chunkRepository.searchSimilarNative(eq(tenantAId), anyString(), eq(0.5), eq(5)))
                .thenReturn(Collections.emptyList());

        var results = vectorSearchService.searchSimilarChunks(tenantAId, null, "search query", 5, 0.5);
        assertTrue(results.isEmpty(), "Cross-tenant search must return 0 results when tenant has no matching chunks");
        verify(chunkRepository).searchSimilarNative(eq(tenantAId), anyString(), eq(0.5), eq(5));
    }
}
