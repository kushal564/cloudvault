package com.cloudvault.upload.dto;

import com.cloudvault.upload.entity.UploadPart;
import com.cloudvault.upload.entity.UploadSession;
import com.cloudvault.upload.entity.UploadStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UploadSessionResponse {
    private UUID id;
    private UUID fileId;
    private String originalFilename;
    private String contentType;
    private long fileSize;
    private boolean isMultipart;
    private long partSize;
    private int totalParts;
    private int uploadedPartsCount;
    private UploadStatus status;
    private Instant expiresAt;
    private Instant createdAt;
    private List<PartStatusDto> parts;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PartStatusDto {
        private int partNumber;
        private long partSize;
        private boolean isUploaded;
        private String etag;
        private Instant uploadedAt;

        public static PartStatusDto from(UploadPart part) {
            return PartStatusDto.builder()
                    .partNumber(part.getPartNumber())
                    .partSize(part.getPartSize())
                    .isUploaded(part.isUploaded())
                    .etag(part.getEtag())
                    .uploadedAt(part.getUploadedAt())
                    .build();
        }
    }

    public static UploadSessionResponse from(UploadSession session, List<UploadPart> parts) {
        int uploadedCount = parts != null ? (int) parts.stream().filter(UploadPart::isUploaded).count() : 0;
        List<PartStatusDto> partDtos = parts != null ? parts.stream().map(PartStatusDto::from).toList() : List.of();

        return UploadSessionResponse.builder()
                .id(session.getId())
                .fileId(session.getFile() != null ? session.getFile().getId() : null)
                .originalFilename(session.getOriginalFilename())
                .contentType(session.getContentType())
                .fileSize(session.getFileSize())
                .isMultipart(session.getUploadId() != null)
                .partSize(session.getPartSize())
                .totalParts(session.getTotalParts())
                .uploadedPartsCount(uploadedCount)
                .status(session.getStatus())
                .expiresAt(session.getExpiresAt())
                .createdAt(session.getCreatedAt())
                .parts(partDtos)
                .build();
    }
}
