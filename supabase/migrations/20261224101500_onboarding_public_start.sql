-- Public onboarding start page (David, 24.12): www.aios.co.il/onboarding gives each visitor a new
-- open onboarding link in the site's org. onboarding-start stores the visitor's keyed IP hash on
-- the link so it can limit links per IP an hour; links made from a card or the Leads screen keep
-- it null. No grant or policy changes: onboarding_links stays service-role only.
ALTER TABLE public.onboarding_links
  ADD COLUMN IF NOT EXISTS ip_hash text CHECK (ip_hash IS NULL OR ip_hash ~ '^[0-9a-f]{64}$');

COMMENT ON COLUMN public.onboarding_links.ip_hash IS
  'HMAC of the visitor IP for links the public start page made (per-IP limit); null otherwise.';

CREATE INDEX IF NOT EXISTS onboarding_links_public_ip_idx
  ON public.onboarding_links (tenant_id, ip_hash, created_at)
  WHERE ip_hash IS NOT NULL;
