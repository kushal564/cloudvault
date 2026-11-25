package com.cloudvault.upload.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "upload_parts")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UploadPart {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private UploadSession session;

    @Column(name = "part_number", nullable = false)
    private int partNumber;

    @Column(length = 255)
    private String etag;

    @Column(name = "part_size", nullable = false)
    private long partSize;

    @Column(name = "is_uploaded", nullable = false)
    @Builder.Default
    private boolean isUploaded = false;

    @Column(name = "uploaded_at")
    private Instant uploadedAt;
}
