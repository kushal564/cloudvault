package com.cloudvault.tenant.service;

import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.quota.entity.StorageQuota;
import com.cloudvault.quota.repository.StorageQuotaRepository;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.tenant.dto.TenantDto;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.repository.TenantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class TenantService {

    private final TenantRepository tenantRepository;
    private final QuotaService quotaService;
    private final StorageQuotaRepository storageQuotaRepository;

    @Transactional
    public Tenant createTenant(String name, SubscriptionPlan plan) {
        String baseSlug = generateSlug(name);
        String slug = baseSlug;
        int counter = 1;
        while (tenantRepository.existsBySlug(slug)) {
            slug = baseSlug + "-" + counter++;
        }

        Tenant tenant = Tenant.builder()
                .name(name.trim())
                .slug(slug)
                .plan(plan != null ? plan : SubscriptionPlan.FREE)
                .build();
        tenant = tenantRepository.save(tenant);

        // Initialize storage quota for the tenant
        quotaService.initQuotaForTenant(tenant, tenant.getPlan());
        log.info("Created tenant: {} ({}) with plan: {}", tenant.getName(), tenant.getId(), tenant.getPlan());
        return tenant;
    }

    @Transactional(readOnly = true)
    public Tenant getTenant(UUID tenantId) {
        return tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found with ID: " + tenantId));
    }

    @Transactional(readOnly = true)
    public TenantDto getTenantDto(UUID tenantId) {
        return toTenantDto(getTenant(tenantId));
    }

    @Transactional(readOnly = true)
    public TenantDto toTenantDto(Tenant tenant) {
        StorageQuota quota = storageQuotaRepository.findByTenantId(tenant.getId()).orElse(null);
        double pct = quota != null
                ? quotaService.calculateUsagePercentage(quota.getUsedStorageBytes(), quota.getMaxStorageBytes())
                : 0.0;
        return TenantDto.from(tenant, quota, pct);
    }

    @Transactional
    public TenantDto updatePlan(UUID tenantId, SubscriptionPlan newPlan) {
        Tenant tenant = getTenant(tenantId);
        tenant.setPlan(newPlan);
        tenant = tenantRepository.save(tenant);

        // Update max quota limit
        StorageQuota quota = storageQuotaRepository.findByTenantId(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Quota not found for tenant: " + tenantId));
        quota.setMaxStorageBytes(newPlan.getMaxStorageBytes());
        storageQuotaRepository.save(quota);

        return TenantDto.from(tenant);
    }

    @Transactional
    public TenantDto updateTenantName(UUID tenantId, String newName) {
        Tenant tenant = getTenant(tenantId);
        tenant.setName(newName.trim());
        tenant = tenantRepository.save(tenant);
        log.info("Updated organization name to '{}' for tenant ID: {}", tenant.getName(), tenantId);
        return TenantDto.from(tenant);
    }

    private String generateSlug(String input) {
        if (input == null || input.isBlank()) {
            return "tenant-" + UUID.randomUUID().toString().substring(0, 8);
        }
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD);
        String slug = normalized.replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        return slug.isBlank() ? "tenant" : slug;
    }
}
