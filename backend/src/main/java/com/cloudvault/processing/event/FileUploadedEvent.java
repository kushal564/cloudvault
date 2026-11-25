package com.cloudvault.processing.event;

import lombok.Getter;
import org.springframework.context.ApplicationEvent;

import java.util.UUID;

@Getter
public class FileUploadedEvent extends ApplicationEvent {

    private final UUID tenantId;
    private final UUID fileId;
    private final String objectKey;
    private final String contentType;

    public FileUploadedEvent(Object source, UUID tenantId, UUID fileId, String objectKey, String contentType) {
        super(source);
        this.tenantId = tenantId;
        this.fileId = fileId;
        this.objectKey = objectKey;
        this.contentType = contentType;
    }
}
