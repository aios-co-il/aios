-- wa_gateway tenancy, phase 3: link an instance to an AIOS client (verified against the tenant in the gateway).
ALTER TABLE wa_gateway.instances
  ADD COLUMN IF NOT EXISTS aios_client_id uuid;

CREATE INDEX IF NOT EXISTS instances_aios_client_id_idx
  ON wa_gateway.instances (aios_client_id)
  WHERE aios_client_id IS NOT NULL;
