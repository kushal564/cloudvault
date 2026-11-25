package com.cloudvault.processing.listener;

import com.cloudvault.processing.event.FileUploadedEvent;
import com.cloudvault.processing.service.DocumentProcessingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class FileUploadedEventListener {

    private final DocumentProcessingService processingService;

    @Async
    @EventListener
    public void onFileUploaded(FileUploadedEvent event) {
        log.info("Received FileUploadedEvent for file: {} (tenant: {})", event.getFileId(), event.getTenantId());
        processingService.processUploadedFileAsync(event.getTenantId(), event.getFileId());
    }
}
