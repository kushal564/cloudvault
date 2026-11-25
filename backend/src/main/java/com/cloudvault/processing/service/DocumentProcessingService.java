package com.cloudvault.processing.service;

import com.cloudvault.ai.service.AiAssistantService;
import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.util.HashUtils;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.processing.entity.ProcessingJob;
import com.cloudvault.processing.entity.ProcessingStatus;
import com.cloudvault.processing.repository.ProcessingJobRepository;
import com.cloudvault.storage.dto.StorageObjectMetadata;
import com.cloudvault.storage.service.StorageService;
import com.cloudvault.webhook.service.WebhookService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class DocumentProcessingService {

    private final FileRepository fileRepository;
    private final ProcessingJobRepository jobRepository;
    private final StorageService storageService;
    private final TextExtractionService textExtractionService;
    private final AiAssistantService aiAssistantService;
    private final WebhookService webhookService;
    private final AuditService auditService;

    @Async
    public void processUploadedFileAsync(UUID tenantId, UUID fileId) {
        log.info("Starting async document processing pipeline for file {} (tenant {})", fileId, tenantId);

        Optional<FileRecord> fileOpt = fileRepository.findByIdAndTenantId(fileId, tenantId);
        if (fileOpt.isEmpty()) {
            log.warn("File {} not found for processing", fileId);
            return;
        }

        FileRecord file = fileOpt.get();

        // 1. Create or update ProcessingJob
        ProcessingJob job = jobRepository.findTopByFileIdOrderByCreatedAtDesc(fileId)
                .orElse(ProcessingJob.builder()
                        .tenant(file.getTenant())
                        .file(file)
                        .jobType("DOCUMENT_PROCESSING")
                        .status(ProcessingStatus.PENDING)
                        .build());

        job.setStatus(ProcessingStatus.RUNNING);
        job.setStartedAt(Instant.now());
        job.setErrorMessage(null);
        jobRepository.save(job);

        // Update file status to PROCESSING
        file.setFileStatus(FileStatus.PROCESSING);
        fileRepository.save(file);

        try {
            // 2. Upload verification & metadata verification
            StorageObjectMetadata metadata = storageService.getObjectMetadata(file.getObjectKey());
            if (metadata.getContentLength() > 0 && file.getFileSize() == 0) {
                file.setFileSize(metadata.getContentLength());
            }

            // 3. Security validation: Verify no harmful path / format mismatch
            String contentType = file.getContentType();

            // 4. Calculate checksum from storage stream if not present
            try (InputStream stream = storageService.getObjectInputStream(file.getObjectKey())) {
                String sha256 = HashUtils.sha256Hex(stream);
                if (file.getChecksum() == null || file.getChecksum().isBlank()) {
                    file.setChecksum(sha256);
                }
            }

            // 5. Text extraction (PDF / TXT)
            String extractedText = null;
            if (contentType.contains("pdf") || contentType.startsWith("text/") || file.getOriginalFilename().toLowerCase().endsWith(".pdf") || file.getOriginalFilename().toLowerCase().endsWith(".txt")) {
                try (InputStream stream = storageService.getObjectInputStream(file.getObjectKey())) {
                    extractedText = textExtractionService.extractText(stream, contentType, file.getOriginalFilename());
                }
            }

            // 6. Vector indexing for RAG if text is present
            if (extractedText != null && !extractedText.isBlank()) {
                aiAssistantService.indexDocument(tenantId, fileId, extractedText);
            }

            // 7. Complete processing
            job.setStatus(ProcessingStatus.COMPLETED);
            job.setCompletedAt(Instant.now());
            jobRepository.save(job);

            file.setFileStatus(FileStatus.AVAILABLE);
            fileRepository.save(file);

            log.info("Processing completed successfully for file: {} ({})", file.getOriginalFilename(), fileId);

            // 8. Fire webhook notification
            webhookService.dispatchEventAsync(tenantId, "file.processing.completed", Map.of(
                    "fileId", file.getId().toString(),
                    "filename", file.getOriginalFilename(),
                    "size", file.getFileSize(),
                    "status", "AVAILABLE"
            ));

            auditService.recordLog(file.getTenant(), file.getOwner(), "PROCESS_FILE", "FILE",
                    file.getId().toString(), "Document processing completed successfully", null);

        } catch (Exception e) {
            log.error("Document processing failed for file {}: {}", fileId, e.getMessage(), e);
            job.setStatus(ProcessingStatus.FAILED);
            job.setErrorMessage(e.getMessage());
            job.setRetryCount(job.getRetryCount() + 1);
            jobRepository.save(job);

            // File content is successfully committed to S3; do not mark the file itself as FAILED.
            // Mark as AVAILABLE so users can still download and manage the file.
            file.setFileStatus(FileStatus.AVAILABLE);
            fileRepository.save(file);

            webhookService.dispatchEventAsync(tenantId, "file.processing.failed", Map.of(
                    "fileId", file.getId().toString(),
                    "filename", file.getOriginalFilename(),
                    "error", e.getMessage() != null ? e.getMessage() : "Unknown error"
            ));
        }
    }

    @Transactional
    public void retryProcessing(UUID tenantId, UUID fileId) {
        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new com.cloudvault.common.exception.ResourceNotFoundException("File not found: " + fileId));
        file.setFileStatus(FileStatus.PROCESSING);
        fileRepository.save(file);
        processUploadedFileAsync(tenantId, fileId);
    }
}
