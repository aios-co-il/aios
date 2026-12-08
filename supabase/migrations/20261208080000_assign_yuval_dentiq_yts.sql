-- Data fix (applied to Production on 2026-12-08 with David's approval, recorded here so every
-- environment matches): Carmen scopes a campaigner to the active clients `client_team` assigns
-- to them, so Yuval (campaigner cbc71e48) could not see Dentiq or YTS. Assign him to both and
-- mark both active. Idempotent, and a no-op where the rows do not exist (Staging seed data).

INSERT INTO public.client_team (client_id, campaigner_id, allocation_percent)
SELECT c.id, cp.id, 100
FROM public.clients AS c
CROSS JOIN public.campaigners AS cp
WHERE c.id IN (
    '56c51416-e2b3-4455-bbe9-866d6bcf7f96', -- dentiq.co.il
    'eaee2310-5e20-43b5-8008-77792a840e7c'  -- YTS
  )
  AND cp.id = 'cbc71e48-f7c7-4562-a0c4-25c2392046d8'
  AND NOT EXISTS (
    SELECT 1
    FROM public.client_team AS ct
    WHERE ct.client_id = c.id
      AND ct.campaigner_id = cp.id
  );

UPDATE public.clients
SET status = 'active'
WHERE id IN (
    '56c51416-e2b3-4455-bbe9-866d6bcf7f96',
    'eaee2310-5e20-43b5-8008-77792a840e7c'
  )
  AND status = 'paused';
