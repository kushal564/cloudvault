package com.cloudvault.ai.entity;

import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.tenant.entity.Tenant;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnTransformer;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "document_chunks")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentChunk {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "file_id", nullable = false)
    private FileRecord file;

    @Column(name = "chunk_index", nullable = false)
    private int chunkIndex;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(name = "token_count", nullable = false)
    @Builder.Default
    private int tokenCount = 0;

    /**
     * Stored in PostgreSQL as native vector(3072).
     * Written via CAST(? AS vector) and read via CAST(embedding_vector AS text).
     */
    @Column(name = "embedding_vector", columnDefinition = "vector(3072)")
    @ColumnTransformer(
            write = "CAST(? AS vector)",
            read = "CAST(embedding_vector AS text)"
    )
    private String embeddingVector;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
