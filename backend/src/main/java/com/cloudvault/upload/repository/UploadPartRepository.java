package com.cloudvault.upload.repository;

import com.cloudvault.upload.entity.UploadPart;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UploadPartRepository extends JpaRepository<UploadPart, UUID> {
    List<UploadPart> findBySessionIdOrderByPartNumberAsc(UUID sessionId);
    Optional<UploadPart> findBySessionIdAndPartNumber(UUID sessionId, int partNumber);
}
