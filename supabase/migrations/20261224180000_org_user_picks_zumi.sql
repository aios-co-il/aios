-- David (24.12): in פ.ד פסגות, זומי is Dani's assistant and Carmen is Raya's.
-- Record Dani's pick of the built-in זומי, so the site and the app show him זומי.
-- Only when Dani is a member of that org and has no pick yet: a pick he makes
-- himself stays, and an environment without him (Staging) is left unchanged.
INSERT INTO public.carmen_persona_choices (tenant_id, user_id, persona_key)
SELECT tu.tenant_id, tu.user_id, 'zumi'
FROM public.tenant_users tu
WHERE tu.tenant_id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d'
  AND tu.user_id = 'bb38af43-ba52-4930-9b3e-4727c199201b'
ON CONFLICT (tenant_id, user_id) DO NOTHING;
