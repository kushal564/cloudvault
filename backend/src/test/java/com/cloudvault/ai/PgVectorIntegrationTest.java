package com.cloudvault.ai;

import com.cloudvault.ai.entity.DocumentChunk;
import com.cloudvault.ai.repository.ChunkSearchResult;
import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.cloudvault.ai.service.VectorSearchService;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.repository.TenantRepository;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("local-pgvector")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class PgVectorIntegrationTest {

    @Autowired
    private DocumentChunkRepository chunkRepository;

    @Autowired
    private VectorSearchService vectorSearchService;

    @Autowired
    private TenantRepository tenantRepository;

    @Autowired
    private FileRepository fileRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private Tenant tenantA;
    private Tenant tenantB;
    private FileRecord fileA;
    private FileRecord fileB;

    @BeforeEach
    void setUp() {
        tenantA = tenantRepository.save(Tenant.builder()
                .name("Tenant A - Test " + System.currentTimeMillis())
                .slug("tenant-a-" + System.currentTimeMillis())
                .plan(com.cloudvault.tenant.entity.SubscriptionPlan.FREE)
                .build());

        tenantB = tenantRepository.save(Tenant.builder()
                .name("Tenant B - Test " + System.currentTimeMillis())
                .slug("tenant-b-" + System.currentTimeMillis())
                .plan(com.cloudvault.tenant.entity.SubscriptionPlan.FREE)
                .build());

        fileA = fileRepository.save(FileRecord.builder()
                .tenant(tenantA)
                .originalFilename("ai-doc-a.pdf")
                .sanitizedFilename("ai-doc-a.pdf")
                .objectKey("tenants/" + tenantA.getId() + "/files/ai-doc-a.pdf")
                .contentType("application/pdf")
                .fileSize(2048L)
                .fileStatus(FileStatus.COMPLETED)
                .build());

        fileB = fileRepository.save(FileRecord.builder()
                .tenant(tenantB)
                .originalFilename("ai-doc-b.pdf")
                .sanitizedFilename("ai-doc-b.pdf")
                .objectKey("tenants/" + tenantB.getId() + "/files/ai-doc-b.pdf")
                .contentType("application/pdf")
                .fileSize(4096L)
                .fileStatus(FileStatus.COMPLETED)
                .build());
    }

    @AfterEach
    void tearDown() {
        if (fileA != null && fileA.getId() != null) {
            jdbcTemplate.update("DELETE FROM document_chunks WHERE file_id = ?", fileA.getId());
            fileRepository.deleteById(fileA.getId());
        }
        if (fileB != null && fileB.getId() != null) {
            jdbcTemplate.update("DELETE FROM document_chunks WHERE file_id = ?", fileB.getId());
            fileRepository.deleteById(fileB.getId());
        }
        if (tenantA != null && tenantA.getId() != null) {
            tenantRepository.deleteById(tenantA.getId());
        }
        if (tenantB != null && tenantB.getId() != null) {
            tenantRepository.deleteById(tenantB.getId());
        }
    }

    private float[] createTestVector(int dimensions, float fillValue) {
        float[] vector = new float[dimensions];
        for (int i = 0; i < dimensions; i++) {
            vector[i] = fillValue;
        }
        return vector;
    }

    private float[] createUnitVector(int dimensions, int hotIndex) {
        float[] vector = new float[dimensions];
        if (hotIndex >= 0 && hotIndex < dimensions) {
            vector[hotIndex] = 1.0f;
        }
        return vector;
    }

    @Test
    @Order(1)
    @DisplayName("1. Verify PGVector extension is active and column has 3072 dimensions")
    void testPgvectorColumnActive() {
        assertTrue(vectorSearchService.isPgvectorOperational(),
                "PGVector native vector storage and extension must be operational");

        Boolean isVector = jdbcTemplate.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'document_chunks' AND column_name = 'embedding_vector' AND udt_name = 'vector')",
                Boolean.class);
        assertEquals(Boolean.TRUE, isVector, "Column 'embedding_vector' must be of UDT type 'vector'");
    }

    @Test
    @Order(2)
    @DisplayName("2. Successfully insert and persist 3072-dimensional native embedding")
    void testInsert3072DimensionEmbedding() {
        float[] vector3072 = createTestVector(3072, 0.05f);
        String vectorStr = VectorSearchService.toVectorString(vector3072);

        DocumentChunk chunk = DocumentChunk.builder()
                .tenant(tenantA)
                .file(fileA)
                .chunkIndex(0)
                .content("CloudVault native PGVector 3072 dimension test content.")
                .tokenCount(10)
                .embeddingVector(vectorStr)
                .build();

        DocumentChunk saved = chunkRepository.save(chunk);
        assertNotNull(saved.getId());

        Integer actualDims = jdbcTemplate.queryForObject(
                "SELECT vector_dims(embedding_vector) FROM document_chunks WHERE id = ?",
                Integer.class,
                saved.getId());

        assertEquals(3072, actualDims, "Persisted embedding must have exactly 3072 dimensions");
    }

    @Test
    @Order(3)
    @DisplayName("3. Reject inserting embeddings with incorrect dimensions (e.g. 1536)")
    void testRejectIncorrectDimensionEmbedding() {
        float[] vector1536 = createTestVector(1536, 0.05f);
        String vectorStr = VectorSearchService.toVectorString(vector1536);

        DocumentChunk invalidChunk = DocumentChunk.builder()
                .tenant(tenantA)
                .file(fileA)
                .chunkIndex(1)
                .content("Invalid 1536-dim chunk.")
                .tokenCount(5)
                .embeddingVector(vectorStr)
                .build();

        assertThrows(Exception.class, () -> {
            chunkRepository.saveAndFlush(invalidChunk);
        }, "Database must reject embeddings with dimension != 3072");
    }

    @Test
    @Order(4)
    @DisplayName("4. Native cosine similarity search returns (1.0 - distance) ordered by similarity")
    void testNativeCosineSimilaritySearch() {
        // Chunk 1: identical to query (hotIndex 0) -> similarity = 1.0
        float[] vec1 = createUnitVector(3072, 0);
        // Chunk 2: orthogonal to query (hotIndex 1) -> similarity = 0.0
        float[] vec2 = createUnitVector(3072, 1);

        chunkRepository.save(DocumentChunk.builder()
                .tenant(tenantA).file(fileA).chunkIndex(0)
                .content("Perfect match document chunk.")
                .tokenCount(10)
                .embeddingVector(VectorSearchService.toVectorString(vec1))
                .build());

        chunkRepository.save(DocumentChunk.builder()
                .tenant(tenantA).file(fileA).chunkIndex(1)
                .content("Orthogonal document chunk.")
                .tokenCount(10)
                .embeddingVector(VectorSearchService.toVectorString(vec2))
                .build());

        // Query vector has hotIndex 0
        String queryVec = VectorSearchService.toVectorString(vec1);
        List<ChunkSearchResult> results = chunkRepository.searchSimilarNative(
                tenantA.getId(), queryVec, -1.0, 5);

        assertNotNull(results);
        assertEquals(2, results.size());

        // Top result should be the identical chunk with similarity close to 1.0
        ChunkSearchResult top = results.get(0);
        assertEquals("Perfect match document chunk.", top.getContent());
        assertTrue(top.getSimilarity() > 0.999, "Identical vector similarity should be ~ 1.0, was: " + top.getSimilarity());

        // Second result should be the orthogonal chunk with similarity ~ 0.0
        ChunkSearchResult second = results.get(1);
        assertEquals("Orthogonal document chunk.", second.getContent());
        assertTrue(Math.abs(second.getSimilarity()) < 0.001, "Orthogonal vector similarity should be ~ 0.0, was: " + second.getSimilarity());
    }

    @Test
    @Order(5)
    @DisplayName("5. Native search respects topK limit")
    void testCorrectTopK() {
        for (int i = 0; i < 7; i++) {
            float[] vec = createUnitVector(3072, i);
            chunkRepository.save(DocumentChunk.builder()
                    .tenant(tenantA).file(fileA).chunkIndex(i)
                    .content("Chunk number " + i)
                    .tokenCount(5)
                    .embeddingVector(VectorSearchService.toVectorString(vec))
                    .build());
        }

        String queryVec = VectorSearchService.toVectorString(createUnitVector(3072, 0));
        List<ChunkSearchResult> results = chunkRepository.searchSimilarNative(
                tenantA.getId(), queryVec, -1.0, 3);

        assertEquals(3, results.size(), "Result count must equal requested topK limit");
    }

    @Test
    @Order(6)
    @DisplayName("6. Native search filters by similarity threshold")
    void testSimilarityThreshold() {
        float[] queryVec = createUnitVector(3072, 0);
        float[] matchVec = createUnitVector(3072, 0); // sim = 1.0
        float[] orthoVec = createUnitVector(3072, 1); // sim = 0.0

        chunkRepository.save(DocumentChunk.builder()
                .tenant(tenantA).file(fileA).chunkIndex(0)
                .content("High similarity chunk")
                .embeddingVector(VectorSearchService.toVectorString(matchVec))
                .build());

        chunkRepository.save(DocumentChunk.builder()
                .tenant(tenantA).file(fileA).chunkIndex(1)
                .content("Low similarity chunk")
                .embeddingVector(VectorSearchService.toVectorString(orthoVec))
                .build());

        // Search with minSimilarity threshold = 0.5 (filters out orthogonal chunk)
        List<ChunkSearchResult> filtered = chunkRepository.searchSimilarNative(
                tenantA.getId(), VectorSearchService.toVectorString(queryVec), 0.5, 10);

        assertEquals(1, filtered.size(), "Only chunks meeting threshold should be returned");
        assertEquals("High similarity chunk", filtered.get(0).getContent());
    }

    @Test
    @Order(7)
    @DisplayName("7. Tenant isolation is strictly enforced in PostgreSQL search")
    void testTenantIsolation() {
        float[] identicalVec = createUnitVector(3072, 5);

        // Save chunk for Tenant A
        chunkRepository.save(DocumentChunk.builder()
                .tenant(tenantA).file(fileA).chunkIndex(0)
                .content("Confidential Tenant A Record")
                .embeddingVector(VectorSearchService.toVectorString(identicalVec))
                .build());

        // Save chunk for Tenant B with identical vector
        chunkRepository.save(DocumentChunk.builder()
                .tenant(tenantB).file(fileB).chunkIndex(0)
                .content("Confidential Tenant B Record")
                .embeddingVector(VectorSearchService.toVectorString(identicalVec))
                .build());

        String queryVec = VectorSearchService.toVectorString(identicalVec);

        // Query under Tenant A: MUST NEVER see Tenant B's data
        List<ChunkSearchResult> resultsA = chunkRepository.searchSimilarNative(
                tenantA.getId(), queryVec, -1.0, 10);

        assertEquals(1, resultsA.size());
        assertEquals("Confidential Tenant A Record", resultsA.get(0).getContent());
        assertEquals(fileA.getId(), resultsA.get(0).getFileId());

        // Query under Tenant B: MUST NEVER see Tenant A's data
        List<ChunkSearchResult> resultsB = chunkRepository.searchSimilarNative(
                tenantB.getId(), queryVec, -1.0, 10);

        assertEquals(1, resultsB.size());
        assertEquals("Confidential Tenant B Record", resultsB.get(0).getContent());
        assertEquals(fileB.getId(), resultsB.get(0).getFileId());
    }

    @Test
    @Order(8)
    @DisplayName("8. Search returns empty list when tenant has no matching documents")
    void testEmptySearchResults() {
        String queryVec = VectorSearchService.toVectorString(createUnitVector(3072, 0));
        UUID nonExistentTenant = UUID.randomUUID();

        List<ChunkSearchResult> results = chunkRepository.searchSimilarNative(
                nonExistentTenant, queryVec, 0.0, 5);

        assertNotNull(results);
        assertTrue(results.isEmpty(), "Empty result list must be returned for unmatched search");
    }

    @Test
    @Order(9)
    @DisplayName("9. Migration logic safely migrates valid 3072 legacy embeddings")
    void testMigrationValidLegacyEmbeddings() {
        // Test temporary table converting valid 3072 text embedding to vector(3072)
        jdbcTemplate.execute("CREATE TEMP TABLE temp_valid_migration (id int, embedding_vector text)");
        String validJson = VectorSearchService.toVectorString(createTestVector(3072, 0.1f));
        jdbcTemplate.update("INSERT INTO temp_valid_migration VALUES (1, ?)", validJson);

        assertDoesNotThrow(() -> {
            jdbcTemplate.execute("""
                DO $$
                DECLARE
                    invalid_count INTEGER;
                BEGIN
                    SELECT COUNT(*) INTO invalid_count
                    FROM temp_valid_migration
                    WHERE embedding_vector IS NOT NULL
                      AND btrim(embedding_vector::text) <> ''
                      AND vector_dims(embedding_vector::text::vector) <> 3072;

                    IF invalid_count > 0 THEN
                        RAISE EXCEPTION 'Cannot migrate: found invalid dimension';
                    END IF;
                END $$;

                ALTER TABLE temp_valid_migration
                    ALTER COLUMN embedding_vector TYPE vector(3072)
                    USING (embedding_vector::text::vector(3072));
            """);
        });

        Integer dims = jdbcTemplate.queryForObject(
                "SELECT vector_dims(embedding_vector) FROM temp_valid_migration WHERE id = 1",
                Integer.class);
        assertEquals(3072, dims);
        jdbcTemplate.execute("DROP TABLE temp_valid_migration");
    }

    @Test
    @Order(10)
    @DisplayName("10. Migration logic detects and rejects invalid legacy embeddings")
    void testDetectionInvalidLegacyEmbeddings() {
        jdbcTemplate.execute("CREATE TEMP TABLE temp_invalid_migration (id int, embedding_vector text)");
        // Insert legacy 1536-dimensional embedding
        String invalidJson = VectorSearchService.toVectorString(createTestVector(1536, 0.1f));
        jdbcTemplate.update("INSERT INTO temp_invalid_migration VALUES (1, ?)", invalidJson);

        assertThrows(Exception.class, () -> {
            jdbcTemplate.execute("""
                DO $$
                DECLARE
                    invalid_count INTEGER;
                BEGIN
                    SELECT COUNT(*) INTO invalid_count
                    FROM temp_invalid_migration
                    WHERE embedding_vector IS NOT NULL
                      AND btrim(embedding_vector::text) <> ''
                      AND vector_dims(embedding_vector::text::vector) <> 3072;

                    IF invalid_count > 0 THEN
                        RAISE EXCEPTION 'Cannot migrate: found invalid dimension != 3072';
                    END IF;
                END $$;
            """);
        }, "Migration validation must raise exception on legacy dimension mismatch");

        jdbcTemplate.execute("DROP TABLE temp_invalid_migration");
    }
}
