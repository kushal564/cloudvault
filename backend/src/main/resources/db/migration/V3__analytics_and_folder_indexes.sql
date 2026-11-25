-- CloudVault V3 Migration: Performance indexes for Analytics and Root Folder queries
-- Compatible with both PostgreSQL and H2

CREATE INDEX IF NOT EXISTS idx_files_tenant_folder_deleted ON files(tenant_id, folder_id, is_deleted);
CREATE INDEX IF NOT EXISTS idx_files_tenant_created_at ON files(tenant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_upload_sessions_completed ON upload_sessions(tenant_id, status, updated_at);
