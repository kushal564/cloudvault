package com.cloudvault.sharing.repository;

import com.cloudvault.sharing.entity.ShareLink;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ShareLinkRepository extends JpaRepository<ShareLink, UUID> {

    @Query("SELECT s FROM ShareLink s JOIN FETCH s.file JOIN FETCH s.tenant WHERE s.tokenHash = :tokenHash AND s.isRevoked = false")
    Optional<ShareLink> findActiveByTokenHash(@Param("tokenHash") String tokenHash);

    List<ShareLink> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);

    List<ShareLink> findByFileIdAndTenantIdOrderByCreatedAtDesc(UUID fileId, UUID tenantId);

    Optional<ShareLink> findByIdAndTenantId(UUID id, UUID tenantId);
}
