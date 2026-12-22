-- The AIOS marketing site's row (site_sites key 'aios') for MarketingCaptain, the org that owns
-- aios.co.il: Lilo's site chat (site-chat) writes its sessions and leads to the org of the first
-- 'aios' row, and Production has none yet. The site editor would create the same row on first
-- open (ensureSite); seeding it first keeps another org's editor from becoming the chat's org.
--
-- Data only, idempotent: inserts nothing where the org does not exist (Staging, local) or an
-- 'aios' row already exists for any org.

INSERT INTO public.site_sites (tenant_id, key)
SELECT t.id, 'aios'
FROM public.tenants t
WHERE t.id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'
  AND NOT EXISTS (SELECT 1 FROM public.site_sites s WHERE s.key = 'aios');
