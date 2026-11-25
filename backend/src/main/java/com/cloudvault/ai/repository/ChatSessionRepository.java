package com.cloudvault.ai.repository;

import com.cloudvault.ai.entity.ChatSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ChatSessionRepository extends JpaRepository<ChatSession, UUID> {
    List<ChatSession> findByTenantIdOrderByUpdatedAtDesc(UUID tenantId);
    Optional<ChatSession> findByIdAndTenantId(UUID id, UUID tenantId);
}
