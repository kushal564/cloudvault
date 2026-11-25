package com.cloudvault.sharing.repository;

import com.cloudvault.sharing.entity.ShareAccessLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ShareAccessLogRepository extends JpaRepository<ShareAccessLog, UUID> {
    List<ShareAccessLog> findByShareLinkIdOrderByAccessedAtDesc(UUID shareId);
}
