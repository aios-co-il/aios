-- The onboarding questions for DMM (David, 31.12), whose cards had none, so no onboarding link
-- could be made from them. A copy of MarketingCaptain's default set without its closing, which
-- holds that org's own phone: DMM's finish screen shows the general thank-you until it sets one.
-- Runs only where both orgs exist (Production), and never over a set DMM already has.
INSERT INTO public.onboarding_question_sets (tenant_id, key, config)
SELECT dmm.id, 'default', source.config - 'closing' - 'knowledge'
FROM public.onboarding_question_sets AS source
JOIN public.tenants AS dmm ON dmm.id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2'
WHERE source.tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'
  AND source.key = 'default'
ON CONFLICT (tenant_id, key) DO NOTHING;
