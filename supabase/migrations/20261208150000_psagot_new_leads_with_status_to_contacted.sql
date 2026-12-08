-- P.D. Psagot leads still in "new" that already had a response status before
-- the trigger leads_move_new_to_contacted (20261208130000) existed: the
-- trigger moves a lead only when its status is set, so these stayed in "new".
-- David approved moving them on 2026-12-08 (35 in a Production read: 29
-- not_relevant, 5 no_answer_1, 1 custom_1794488720630). They move to
-- "contacted" only while that stage is active, and each lead's old stage is
-- kept in lead_orphan_stage_moves so the move can be undone. On Staging this
-- matches no rows (the tenant does not exist there).

WITH stale_new AS (
  SELECT l.id, l.tenant_id, l.status
  FROM public.leads l
  WHERE l.tenant_id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d'::uuid
    AND l.status = 'new'
    AND NULLIF(l.response_status, '') IS NOT NULL
    AND l.response_status <> 'no_status'
    AND EXISTS (
      SELECT 1 FROM public.lead_pipeline_stages s
      WHERE s.tenant_id = l.tenant_id AND s.stage_key = 'contacted' AND s.is_active
    )
),
saved AS (
  INSERT INTO public.lead_orphan_stage_moves (lead_id, tenant_id, old_status)
  SELECT id, tenant_id, status FROM stale_new
  ON CONFLICT (tenant_id, lead_id) DO NOTHING
  RETURNING lead_id, tenant_id
)
UPDATE public.leads l
SET status = 'contacted'
FROM saved
WHERE l.id = saved.lead_id AND l.tenant_id = saved.tenant_id;
