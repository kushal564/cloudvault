-- CloudVault V2 Migration: Tenant Member Status and Extended Roles
-- Compatible with both PostgreSQL and H2

ALTER TABLE tenant_members ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'ACTIVE';
UPDATE tenant_members SET status = 'ACTIVE' WHERE status IS NULL;
