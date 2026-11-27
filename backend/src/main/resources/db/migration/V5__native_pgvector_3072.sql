-- ============================================================
-- V5: Native PGVector 3072-Dimensional Embeddings
-- ============================================================

-- 1. Enable PGVector extension if not already enabled
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Validate existing embeddings have exactly 3072 dimensions and convert column to vector(3072)
DO $$
DECLARE
    col_type TEXT;
    invalid_count INTEGER;
BEGIN
    SELECT udt_name INTO col_type
    FROM information_schema.columns
    WHERE table_name = 'document_chunks' AND column_name = 'embedding_vector';

    IF col_type = 'text' OR col_type = 'varchar' THEN
        -- Validate legacy embeddings
        SELECT COUNT(*) INTO invalid_count
        FROM document_chunks
        WHERE embedding_vector IS NOT NULL
          AND btrim(embedding_vector::text) <> ''
          AND vector_dims(embedding_vector::text::vector) <> 3072;

        IF invalid_count > 0 THEN
            RAISE EXCEPTION 'Cannot migrate: found % document_chunks with embedding dimension != 3072', invalid_count;
        END IF;

        -- Convert to native vector(3072)
        EXECUTE 'ALTER TABLE document_chunks
                 ALTER COLUMN embedding_vector TYPE vector(3072)
                 USING (
                     CASE
                         WHEN embedding_vector IS NULL OR btrim(embedding_vector::text) = '''' THEN NULL
                         ELSE embedding_vector::text::vector(3072)
                     END
                 )';
    END IF;
END $$;
