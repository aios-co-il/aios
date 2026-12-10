-- P.D. Psagot leads still in "new" that already had a response status before
-- the trigger leads_move_new_to_contacted (20261208130000) existed: the
-- trigger moves a lead only when its status is set, so these stayed in "new".
-- David approved moving them on 2026-12-08 (35 in a Production read: 29
-- not_relevant, 5 no_answer_1, 1 custom_1794488720630). Only leads created
-- before that read match. They move to "contacted" while that stage is
-- active; each old stage ('new') is kept in lead_orphan_stage_moves so this
-- batch can be undone by old_status = 'new'. The counts before and after are
-- logged. On Staging this matches no rows (the tenant does not exist there).

-- Moves the stale "new" leads and logs the counts.
DO $fix$
DECLARE
  v_tenant constant uuid := 'ac7f9a3e-a042-4a64-afea-53e21a544d3d';
  v_before integer;
  v_moved integer;
  v_after integer;
BEGIN
  CREATE TEMP TABLE stale_new ON COMMIT DROP AS
  SELECT l.id, l.tenant_id, l.status
  FROM public.leads l
  WHERE l.tenant_id = v_tenant
    AND l.status = 'new'
    AND NULLIF(l.response_status, '') IS NOT NULL
    AND l.response_status <> 'no_status'
    AND l.created_at < '2026-12-08T16:00:00Z'::timestamptz;
  SELECT count(*) INTO v_before FROM stale_new;

  IF NOT EXISTS (
    SELECT 1 FROM public.lead_pipeline_stages s
    WHERE s.tenant_id = v_tenant AND s.stage_key = 'contacted' AND s.is_active
  ) THEN
    RAISE NOTICE 'psagot new→contacted: % leads match but there is no active contacted stage; nothing moved', v_before;
    RETURN;
  END IF;

  INSERT INTO public.lead_orphan_stage_moves (lead_id, tenant_id, old_status)
  SELECT id, tenant_id, status FROM stale_new
  ON CONFLICT (tenant_id, lead_id)
  DO UPDATE SET old_status = EXCLUDED.old_status, moved_at = now();

  UPDATE public.leads l
  SET status = 'contacted'
  FROM stale_new s
  WHERE l.id = s.id AND l.tenant_id = s.tenant_id;
  GET DIAGNOSTICS v_moved = ROW_COUNT;

  SELECT count(*) INTO v_after
  FROM public.leads l
  JOIN stale_new s ON s.id = l.id
  WHERE l.status = 'new';

  RAISE NOTICE 'psagot new→contacted: before %, moved %, still in new %', v_before, v_moved, v_after;
END;
$fix$;
