-- The onboarding finish screen shows a phone for a human contact (David, 23.12: "שלי").
-- MarketingCaptain's default question set gets the phone of David's own campaigner card,
-- read from the database at apply time so the number is not written in this repository.
-- Runs only where that campaigner belongs to the set's org; a closing phone already set stays.
UPDATE public.onboarding_question_sets AS s
SET config = jsonb_set(
      s.config,
      '{closing}',
      coalesce(s.config -> 'closing', '{}'::jsonb)
        || jsonb_build_object('phone', regexp_replace(c.phone, '[^0-9+]', '', 'g'))
    ),
    updated_at = now()
FROM public.campaigners AS c
WHERE c.id = '3d58377d-1518-4067-82d7-34bb615d3039'
  AND c.tenant_id = s.tenant_id
  AND s.key = 'default'
  AND regexp_replace(coalesce(c.phone, ''), '[^0-9+]', '', 'g') ~ '^\+?[0-9]{9,15}$'
  AND coalesce(s.config #>> '{closing,phone}', '') = '';
