-- WhatsApp media that a project can pull from any line. A session with SQL access calls
-- wa_media_link(tenant, message) and gets a short-lived link on the public API domain. The
-- wa-media edge function behind the link downloads the file from the line's provider the first
-- time (the provider hosts are blocked from the agents' cloud, not from edge functions), keeps
-- it in the private wa-media bucket under the tenant's folder, and redirects to a signed URL.

-- Files kept from WhatsApp messages: one per message of a tenant. Service role only.
CREATE TABLE IF NOT EXISTS public.wa_message_media (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  bucket_path text NOT NULL,
  mime_type text NOT NULL,
  file_size bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, message_id)
);

ALTER TABLE public.wa_message_media ENABLE ROW LEVEL SECURITY;

-- Links handed out by wa_media_link: only a hash of each token is kept. Service role only.
CREATE TABLE IF NOT EXISTS public.wa_media_links (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, token_hash)
);

CREATE INDEX IF NOT EXISTS wa_media_links_expires_at_idx
  ON public.wa_media_links (expires_at);

ALTER TABLE public.wa_media_links ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.wa_message_media, public.wa_media_links FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.wa_message_media, public.wa_media_links TO service_role;

-- Private bucket: no storage policies, so only the service role reads and writes it.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('wa-media', 'wa-media', false, 52428800)
ON CONFLICT (id) DO NOTHING;

-- The public API domain for links people and agents get (never <ref>.supabase.co). Seeded once
-- from the project's own address; an environment that is neither Production nor Staging keeps
-- project_url, which wa_media_link falls back to.
DO $$
DECLARE
  v_project text;
  v_public text;
BEGIN
  IF EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'public_api_url') THEN
    RETURN;
  END IF;
  SELECT decrypted_secret INTO v_project
  FROM vault.decrypted_secrets
  WHERE name = 'project_url';
  v_public := CASE
    WHEN v_project LIKE 'https://nzuaubfalileuihehlso.%' THEN 'https://api.aios.co.il'
    WHEN v_project LIKE 'https://qszirhxqrecaiilxnxxe.%' THEN 'https://api-staging.aios.co.il'
  END;
  IF v_public IS NULL THEN
    RAISE NOTICE 'public_api_url not seeded: project_url is not Production or Staging';
    RETURN;
  END IF;
  PERFORM vault.create_secret(v_public, 'public_api_url', 'Public API domain for links people and agents get');
END $$;

-- A link, valid p_valid_minutes, to the media of one message of the tenant; refuses a message
-- of any other tenant. Expired links older than a day are cleared on the way.
CREATE OR REPLACE FUNCTION public.wa_media_link(
  p_tenant_id uuid,
  p_message_id uuid,
  p_valid_minutes integer DEFAULT 60
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_base text;
  v_token text;
BEGIN
  IF p_valid_minutes IS NULL OR p_valid_minutes < 1 OR p_valid_minutes > 1440 THEN
    RAISE EXCEPTION 'p_valid_minutes must be between 1 and 1440';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.chat_messages
    WHERE id = p_message_id AND tenant_id = p_tenant_id
  ) THEN
    RAISE EXCEPTION 'message not found for this tenant';
  END IF;

  SELECT COALESCE(
    (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'public_api_url'),
    (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
  ) INTO v_base;
  IF v_base IS NULL THEN
    RAISE EXCEPTION 'vault has neither public_api_url nor project_url';
  END IF;

  DELETE FROM public.wa_media_links WHERE expires_at < now() - interval '1 day';

  -- Two random UUIDs: 244 random bits, hex only, so the token needs no URL escaping.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  INSERT INTO public.wa_media_links (tenant_id, token_hash, message_id, expires_at)
  VALUES (
    p_tenant_id,
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
    p_message_id,
    now() + make_interval(mins => p_valid_minutes)
  );

  RETURN rtrim(v_base, '/') || '/functions/v1/wa-media?tenant=' || p_tenant_id
    || '&t=' || v_token;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_media_link(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_media_link(uuid, uuid, integer) TO service_role;
