-- CloudVault V4 Migration: Persistent Storage Activity Events for Daily Upload & Deletion Telemetry
-- Compatible with both PostgreSQL and H2

CREATE TABLE IF NOT EXISTS storage_activity_events (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    file_id UUID,
    event_type VARCHAR(50) NOT NULL,
    file_size BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_storage_activity_tenant_created
    ON storage_activity_events(tenant_id, created_at);

CREATE INDEX IF NOT EXISTS idx_storage_activity_file_event
    ON storage_activity_events(tenant_id, file_id, event_type);

-- Backfill historical successful uploads from existing file records (active and soft-deleted)
INSERT INTO storage_activity_events (id, tenant_id, file_id, event_type, file_size, created_at)
SELECT f.id, f.tenant_id, f.id, 'UPLOAD', f.file_size, f.created_at
FROM files f
WHERE f.file_status IN ('AVAILABLE', 'PROCESSING', 'COMPLETED')
  AND NOT EXISTS (
      SELECT 1 FROM storage_activity_events e WHERE e.id = f.id
  );
