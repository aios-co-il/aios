-- Ad account watch: every 5 minutes ad-account-watch reads the state of the Meta ad accounts of
-- the listed agencies' active clients, and tells one manager on WhatsApp when an account stops
-- and when it runs again. The 2-hourly fb-campaign-monitor misses short stops and sends nothing.
--
-- Both tables are for the service role only: RLS is on without policies, and anon and
-- authenticated get no grant.
--
-- Rollback: SELECT cron.unschedule('ad-account-watch'); then drop the two tables.
CREATE TABLE IF NOT EXISTS public.ad_account_watch_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  send_tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  daytime_only boolean NOT NULL DEFAULT true,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, agency_id, recipient_user_id)
);

COMMENT ON TABLE public.ad_account_watch_scopes IS
  'Agencies whose clients'' Meta ad accounts ad-account-watch reads, and the manager each reports to. send_tenant_id: the org whose Carmen line sends.';

-- One row per ad account that ever stopped: its current or last incident.
CREATE TABLE IF NOT EXISTS public.ad_account_watch_incidents (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  ad_account_id text NOT NULL,
  problem text,
  opened_at timestamptz,
  closed_at timestamptz,
  pending text CHECK (pending IN ('opened', 'worse', 'reminder', 'recovered')),
  notified_at timestamptz,
  reminded_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, ad_account_id)
);

COMMENT ON COLUMN public.ad_account_watch_incidents.problem IS
  'What stopped the account (status:<account_status>[:<disable_reason>], billing_ads, spend_cap); null when it runs.';
COMMENT ON COLUMN public.ad_account_watch_incidents.pending IS
  'The WhatsApp that waits to be sent; null when none does.';

ALTER TABLE public.ad_account_watch_scopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_account_watch_incidents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ad_account_watch_scopes, public.ad_account_watch_incidents
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ad_account_watch_scopes, public.ad_account_watch_incidents TO service_role;

-- Three agencies, one of them with clients in two orgs. The recipient is the member on the sending
-- org's report list who owns both that org and the clients' org. A database without them gets no
-- scope.
INSERT INTO public.ad_account_watch_scopes
  (tenant_id, agency_id, recipient_user_id, send_tenant_id)
SELECT watched.tenant_id, watched.agency_id, recipient.user_id, recipient.tenant_id
FROM (VALUES
  ('6ad8f321-25db-4a04-8e44-e57a7c8961b2'::uuid, '38cf0e62-1913-45cb-b917-88e421974fb1'::uuid),
  ('2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'::uuid, '38cf0e62-1913-45cb-b917-88e421974fb1'::uuid),
  ('2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'::uuid, 'f439fa78-a8ed-4cc1-a3f8-6016521d1561'::uuid),
  ('2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'::uuid, '13147295-9bdd-49ac-a9d5-4a7bae2f3620'::uuid)
) AS watched (tenant_id, agency_id)
JOIN public.agencies AS agency ON agency.id = watched.agency_id
JOIN public.carmen_report_recipients AS recipient
  ON recipient.tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'
JOIN public.tenant_users AS client_org_owner
  ON client_org_owner.tenant_id = watched.tenant_id
  AND client_org_owner.user_id = recipient.user_id
  AND client_org_owner.role = 'owner'
JOIN public.tenant_users AS sending_org_owner
  ON sending_org_owner.tenant_id = recipient.tenant_id
  AND sending_org_owner.user_id = recipient.user_id
  AND sending_org_owner.role = 'owner'
ON CONFLICT DO NOTHING;

-- Every 5 minutes. Skips with a NOTICE when pg_cron, Vault or the project_url /
-- service_role_key secrets are missing, or when a job already calls the function.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'ad-account-watch cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'ad-account-watch'
       OR command ~ '/functions/v1/ad-account-watch([^A-Za-z0-9_-]|$)'
  ) THEN
    RAISE NOTICE 'ad-account-watch cron: a job already calls the function, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'ad-account-watch cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'ad-account-watch',
    '*/5 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/ad-account-watch',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 120000
      );
    $cron$
  );
END;
$$;
