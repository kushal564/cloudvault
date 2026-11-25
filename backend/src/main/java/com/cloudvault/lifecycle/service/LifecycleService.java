package com.cloudvault.lifecycle.service;

import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.file.service.FileService;
import com.cloudvault.lifecycle.dto.DeletedFileResponse;
import com.cloudvault.lifecycle.dto.LifecyclePolicyDto;
import com.cloudvault.lifecycle.entity.LifecyclePolicy;
import com.cloudvault.lifecycle.repository.LifecyclePolicyRepository;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class LifecycleService {

    private final LifecyclePolicyRepository policyRepository;
    private final FileRepository fileRepository;
    private final FileService fileService;
    private final TenantService tenantService;

    @Transactional
    public LifecyclePolicyDto createPolicy(UUID tenantId, LifecyclePolicyDto dto) {
        Tenant tenant = tenantService.getTenant(tenantId);
        LifecyclePolicy policy = LifecyclePolicy.builder()
                .tenant(tenant)
                .name(dto.getName().trim())
                .archiveAfterDays(dto.getArchiveAfterDays())
                .deleteAfterDays(dto.getDeleteAfterDays())
                .isActive(dto.isActive())
                .build();
        policy = policyRepository.save(policy);
        log.info("Created lifecycle policy: {} for tenant: {}", policy.getName(), tenantId);
        return LifecyclePolicyDto.from(policy);
    }

    @Transactional(readOnly = true)
    public List<LifecyclePolicyDto> listPolicies(UUID tenantId) {
        return policyRepository.findByTenantIdOrderByCreatedAtDesc(tenantId)
                .stream()
                .map(LifecyclePolicyDto::from)
                .toList();
    }

    @Transactional
    public void deletePolicy(UUID tenantId, UUID policyId) {
        LifecyclePolicy policy = policyRepository.findByIdAndTenantId(policyId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Policy not found: " + policyId));
        policyRepository.delete(policy);
        log.info("Deleted lifecycle policy: {} for tenant: {}", policyId, tenantId);
    }

    @Transactional(readOnly = true)
    public List<DeletedFileResponse> getRecycleBinFiles(UUID tenantId) {
        List<FileRecord> deleted = fileRepository.findByTenantIdAndIsDeletedTrueOrderByDeletedAtDesc(tenantId);
        return deleted.stream().map(f -> DeletedFileResponse.from(f, 30)).toList();
    }

    @Transactional
    public void restoreFile(UUID tenantId, UUID fileId) {
        fileService.restoreFile(tenantId, fileId);
    }

    @Transactional
    public void purgeFile(UUID tenantId, UUID fileId) {
        fileService.permanentDeleteFile(tenantId, fileId);
    }

    @Scheduled(cron = "0 0 2 * * *") // Daily at 2:00 AM
    @Transactional
    public void executeRetentionCleanup() {
        log.info("Running daily lifecycle policy retention cleanup...");
        Instant cutoff = Instant.now().minus(30, ChronoUnit.DAYS);
        List<FileRecord> expiredFiles = fileRepository.findSoftDeletedFilesOlderThan(cutoff);

        for (FileRecord file : expiredFiles) {
            try {
                log.info("Purging expired soft-deleted file '{}' ({}) based on 30-day lifecycle policy",
                        file.getOriginalFilename(), file.getId());
                fileService.permanentDeleteFile(file.getTenant().getId(), file.getId());
            } catch (Exception e) {
                log.error("Failed to purge expired file {}: {}", file.getId(), e.getMessage());
            }
        }
    }
}
