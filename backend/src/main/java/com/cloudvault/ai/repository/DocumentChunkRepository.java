
package com.cloudvault.ai.repository;

import com.cloudvault.ai.entity.DocumentChunk;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface DocumentChunkRepository extends JpaRepository<DocumentChunk, UUID> {

    @Query("SELECT c FROM DocumentChunk c JOIN FETCH c.file WHERE c.tenant.id = :tenantId")
    List<DocumentChunk> findByTenantIdWithFile(@Param("tenantId") UUID tenantId);

    @Query("SELECT c FROM DocumentChunk c JOIN FETCH c.file WHERE c.tenant.id = :tenantId AND c.file.id = :fileId ORDER BY c.chunkIndex ASC")
    List<DocumentChunk> findByTenantIdAndFileId(
            @Param("tenantId") UUID tenantId,
            @Param("fileId") UUID fileId
    );

    long countByTenantId(UUID tenantId);

    @Modifying
    @Query("DELETE FROM DocumentChunk c WHERE c.file.id = :fileId")
    void deleteByFileId(@Param("fileId") UUID fileId);

    /**
     * Native PostgreSQL PGVector cosine similarity search across all document chunks
     * of an authenticated tenant.
     *
     * Computes similarity as:
     * (1.0 - (c.embedding_vector <=> CAST(:queryVector AS vector))).
     *
     * Strictly enforces tenant isolation inside SQL (c.tenant_id = :tenantId).
     */
    @Query(value = """
            SELECT
                c.id AS id,
                c.file_id AS fileId,
                f.original_filename AS originalFilename,
                c.chunk_index AS chunkIndex,
                c.content AS content,
                c.token_count AS tokenCount,
                (1.0 - (c.embedding_vector <=> CAST(:queryVector AS vector))) AS similarity
            FROM document_chunks c
            JOIN files f ON f.id = c.file_id
            WHERE c.tenant_id = :tenantId
              AND c.embedding_vector IS NOT NULL
              AND (1.0 - (c.embedding_vector <=> CAST(:queryVector AS vector))) >= :minSimilarity
            ORDER BY c.embedding_vector <=> CAST(:queryVector AS vector) ASC
            LIMIT :topK
            """, nativeQuery = true)
    List<ChunkSearchResult> searchSimilarNative(
            @Param("tenantId") UUID tenantId,
            @Param("queryVector") String queryVector,
            @Param("minSimilarity") double minSimilarity,
            @Param("topK") int topK
    );

    /**
     * Native PostgreSQL PGVector cosine similarity search filtered to a specific
     * document of an authenticated tenant.
     */
    @Query(value = """
            SELECT
                c.id AS id,
                c.file_id AS fileId,
                f.original_filename AS originalFilename,
                c.chunk_index AS chunkIndex,
                c.content AS content,
                c.token_count AS tokenCount,
                (1.0 - (c.embedding_vector <=> CAST(:queryVector AS vector))) AS similarity
            FROM document_chunks c
            JOIN files f ON f.id = c.file_id
            WHERE c.tenant_id = :tenantId
              AND c.file_id = :fileId
              AND c.embedding_vector IS NOT NULL
              AND (1.0 - (c.embedding_vector <=> CAST(:queryVector AS vector))) >= :minSimilarity
            ORDER BY c.embedding_vector <=> CAST(:queryVector AS vector) ASC
            LIMIT :topK
            """, nativeQuery = true)
    List<ChunkSearchResult> searchSimilarByFileNative(
            @Param("tenantId") UUID tenantId,
            @Param("fileId") UUID fileId,
            @Param("queryVector") String queryVector,
            @Param("minSimilarity") double minSimilarity,
            @Param("topK") int topK
    );

    /**
     * Diagnostic query to verify that PostgreSQL PGVector extension
     * and column vector(3072) are active.
     */
    @Query(value = """
            SELECT EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_name = 'document_chunks'
                  AND column_name = 'embedding_vector'
                  AND udt_name = 'vector'
            )
            """, nativeQuery = true)
    boolean isPgvectorColumnActive();
}
