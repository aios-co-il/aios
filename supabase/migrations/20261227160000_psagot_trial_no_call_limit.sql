-- The owner's request (27.12): no daily limit on live calls in the key trial of
-- the פ.ד פסגות org. calls_per_day is NOT NULL and 0 means no calls, so the
-- limit becomes a number no day reaches. The trial's chat and speech limits and
-- its end date stay, and it still ends by itself at expires_at. An environment
-- without the org or the trial is unchanged.
--
-- Rollback: UPDATE public.org_key_trials SET calls_per_day = 10
--           WHERE tenant_id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d';
UPDATE public.org_key_trials
SET calls_per_day = 100000
WHERE tenant_id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d'
  AND calls_per_day < 100000;
