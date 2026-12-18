-- Outbound intents for the private self-chat echo guard. A Manus line mirrors each
-- text it sends back to manus-wa-webhook as a fromMe event; on the owner's chat with the line
-- itself, that mirror must not reach project or direct routing again. send-manus-wa-message
-- records the text it is about to send BEFORE it calls the line's gateway, and the webhook's
-- echo guard (supabase/functions/_shared/whatsapp-channel/private-echo.ts) consumes the
-- matching intent, so the mirror is recognised even when it arrives before the send's
-- chat_messages row, which is written only after the gateway answers.
--
-- whatsapp_outbound_intents: one row per private send. The key is the line's tenant, the line,
-- the recipient's phone match key and a hash of the trimmed text; the text itself stays in
-- chat_messages. A send the gateway refuses deletes its row; the rest expire after 10 minutes
-- and a cron job clears them. Service role only: the edge functions read and write it.
--
-- Triggers fired: none. No existing row changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.whatsapp_outbound_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES public.tenant_integrations(id) ON DELETE CASCADE,
  -- The recipient: the last 9 digits of its phone (phoneMatchKey in _shared/telephony/phone.ts).
  chat_key text NOT NULL,
  -- SHA-256 (hex) of the trimmed message text.
  message_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '10 minutes',
  CONSTRAINT whatsapp_outbound_intents_chat_key_chk CHECK (chat_key ~ '^[0-9]{7,9}$'),
  CONSTRAINT whatsapp_outbound_intents_message_hash_chk CHECK (message_hash ~ '^[0-9a-f]{64}$')
);

COMMENT ON TABLE public.whatsapp_outbound_intents IS
  'Private Manus sends recorded before the gateway call, so the self-chat echo guard drops their mirror. Service role only.';

-- The echo guard's lookup: this line's live intents for this chat and text.
CREATE INDEX IF NOT EXISTS whatsapp_outbound_intents_match_idx
  ON public.whatsapp_outbound_intents (tenant_id, integration_id, chat_key, message_hash, expires_at);

-- The cleanup job's scan.
CREATE INDEX IF NOT EXISTS whatsapp_outbound_intents_expires_at_idx
  ON public.whatsapp_outbound_intents (expires_at);

-- No policies: service role only.
ALTER TABLE public.whatsapp_outbound_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_outbound_intents FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.whatsapp_outbound_intents TO service_role;

-- Every 10 minutes: delete the intents that expired.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'whatsapp outbound intents cleanup cron: pg_cron not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'whatsapp-outbound-intents-cleanup') THEN
    RAISE NOTICE 'whatsapp outbound intents cleanup cron: already scheduled, left unchanged';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'whatsapp-outbound-intents-cleanup',
    '*/10 * * * *',
    $cron$DELETE FROM public.whatsapp_outbound_intents WHERE expires_at < now()$cron$
  );
END;
$$;
