-- Public onboarding start page (David, 24.12): www.aios.co.il/onboarding gives each visitor a new
-- open onboarding link in the site's org. onboarding-start stores the visitor's keyed IP hash on
-- the link so it can limit links per IP an hour; links made from a card or the Leads screen keep
-- it null. onboarding_links keeps its grants (service role only); the new function below runs
-- for the service role only.
ALTER TABLE public.onboarding_links
  ADD COLUMN IF NOT EXISTS ip_hash text CHECK (ip_hash IS NULL OR ip_hash ~ '^[0-9a-f]{64}$');

COMMENT ON COLUMN public.onboarding_links.ip_hash IS
  'HMAC of the visitor IP for links the public start page made (per-IP limit); null otherwise.';

CREATE INDEX IF NOT EXISTS onboarding_links_public_ip_idx
  ON public.onboarding_links (tenant_id, ip_hash, created_at)
  WHERE ip_hash IS NOT NULL;

-- Opens one public link when the IP and the org are under their limits, in one transaction under
-- a per-org lock, so concurrent requests cannot pass the counts together. Counts only links that
-- carry an ip_hash (links from a card or the Leads screen don't count). The caller passes the
-- site's org from site_sites and that org's own question set. Returns ok | ip_limit | daily_limit.
CREATE OR REPLACE FUNCTION public.onboarding_claim_public_link(
  p_tenant_id uuid,
  p_question_set_id uuid,
  p_token_hash text,
  p_ip_hash text,
  p_max_ip_links_hour integer,
  p_max_tenant_links_day integer
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('onboarding_public:' || p_tenant_id::text, 0));

  IF (
    SELECT count(*) FROM onboarding_links
    WHERE tenant_id = p_tenant_id
      AND ip_hash = p_ip_hash
      AND created_at >= now() - interval '1 hour'
  ) >= p_max_ip_links_hour THEN
    RETURN 'ip_limit';
  END IF;

  IF (
    SELECT count(*) FROM onboarding_links
    WHERE tenant_id = p_tenant_id
      AND ip_hash IS NOT NULL
      AND created_at >= now() - interval '1 day'
  ) >= p_max_tenant_links_day THEN
    RETURN 'daily_limit';
  END IF;

  INSERT INTO onboarding_links (tenant_id, question_set_id, token_hash, ip_hash)
  VALUES (p_tenant_id, p_question_set_id, p_token_hash, p_ip_hash);
  RETURN 'ok';
END;
$fn$;

REVOKE ALL ON FUNCTION public.onboarding_claim_public_link(uuid, uuid, text, text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_claim_public_link(uuid, uuid, text, text, integer, integer)
  TO service_role;
