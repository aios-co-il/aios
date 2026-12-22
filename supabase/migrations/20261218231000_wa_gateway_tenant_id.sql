-- wa_gateway tenancy, phase 2: tenant_id on users and instances.
-- Additive and nullable on purpose. NOT NULL and any unique index on users(tenant_id) are NOT part
-- of this migration: add them in a later migration only after the backfill
-- (wa-gateway scripts/backfill-tenant-id.ts --execute) is verified on Staging.

ALTER TABLE wa_gateway.users
  ADD COLUMN IF NOT EXISTS tenant_id uuid;

ALTER TABLE wa_gateway.instances
  ADD COLUMN IF NOT EXISTS tenant_id uuid;

CREATE INDEX IF NOT EXISTS users_tenant_id_idx ON wa_gateway.users (tenant_id);
CREATE INDEX IF NOT EXISTS instances_tenant_id_idx ON wa_gateway.instances (tenant_id);
