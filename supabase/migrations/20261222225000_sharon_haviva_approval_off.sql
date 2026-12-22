-- Sharon Haviva's org (94239fd2) runs its agent's sends without approval,
-- as David asked on 22.12: "אי אפשר שזה יחכה לאישור".
-- The org was created after 20261222090000 seeded a row for every org, so it
-- has no row, and no row means the switch is on.
--
-- Pinned by id: on a database without the org (Staging, Preview) this inserts
-- nothing. A row that already exists is kept, so a choice made on the screen
-- is never overwritten.
-- Triggers fired: none (insert only; the updated_at trigger is on UPDATE).
-- Safe to re-run.

INSERT INTO public.tenant_agent_approval_settings (tenant_id, outbound_requires_approval)
SELECT id, false
FROM public.tenants
WHERE id = '94239fd2-9946-40ba-8217-5a4d4bf61d81'
ON CONFLICT (tenant_id) DO NOTHING;
