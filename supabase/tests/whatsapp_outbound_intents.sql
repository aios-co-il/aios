-- Outbound intents of the private self-chat echo guard (20261218060000_whatsapp_outbound_intents):
-- service role only, keys checked, expired rows cleared by the cleanup job's statement. Synthetic
-- rows inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tenant uuid;
  v_line uuid;
  v_role text;
  v_privilege text;
  v_bad text := '';
  v_left int;
  v_hash text := encode(sha256(convert_to('שלום', 'UTF8')), 'hex');
BEGIN
  -- 1. Service role only: RLS on, no policies, nothing granted to anon or authenticated.
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.whatsapp_outbound_intents'::regclass) THEN
    RAISE EXCEPTION '1: row level security is off';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'whatsapp_outbound_intents') THEN
    RAISE EXCEPTION '1: a policy exposes the table';
  END IF;
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH v_privilege IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
      IF has_table_privilege(v_role, 'public.whatsapp_outbound_intents', v_privilege) THEN
        v_bad := v_bad || ' ' || v_role || ':' || v_privilege;
      END IF;
    END LOOP;
  END LOOP;
  IF NOT has_table_privilege('service_role', 'public.whatsapp_outbound_intents', 'SELECT,INSERT,DELETE') THEN
    v_bad := v_bad || ' no-service_role';
  END IF;
  IF v_bad <> '' THEN
    RAISE EXCEPTION '1: wrong grants:%', v_bad;
  END IF;

  -- 2. A send's intent is keyed by its line's tenant and the line; bad keys are refused.
  SELECT id INTO v_tenant FROM public.tenants ORDER BY id LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'Requires a tenant'; END IF;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type)
  VALUES (v_tenant, 'manus_wa') RETURNING id INTO v_line;

  INSERT INTO public.whatsapp_outbound_intents (tenant_id, integration_id, chat_key, message_hash)
  VALUES (v_tenant, v_line, '501234567', v_hash);
  BEGIN
    INSERT INTO public.whatsapp_outbound_intents (tenant_id, integration_id, chat_key, message_hash)
    VALUES (v_tenant, v_line, '972501234567@c.us', v_hash);
    RAISE EXCEPTION '2: a chat id was taken for a chat key';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.whatsapp_outbound_intents (tenant_id, integration_id, chat_key, message_hash)
    VALUES (v_tenant, v_line, '501234567', 'שלום');
    RAISE EXCEPTION '2: message text was taken for its hash';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- 3. The cleanup job's statement deletes only expired intents.
  INSERT INTO public.whatsapp_outbound_intents (tenant_id, integration_id, chat_key, message_hash, expires_at)
  VALUES (v_tenant, v_line, '501234567', v_hash, now() - interval '1 minute');
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE (SELECT command FROM cron.job WHERE jobname = 'whatsapp-outbound-intents-cleanup');
  ELSE
    DELETE FROM public.whatsapp_outbound_intents WHERE expires_at < now();
  END IF;
  SELECT count(*) INTO v_left FROM public.whatsapp_outbound_intents WHERE integration_id = v_line;
  IF v_left <> 1 THEN
    RAISE EXCEPTION '3: % intents left, expected the live one', v_left;
  END IF;

  -- 4. Removing the line removes its intents.
  DELETE FROM public.tenant_integrations WHERE id = v_line;
  IF EXISTS (SELECT 1 FROM public.whatsapp_outbound_intents WHERE integration_id = v_line) THEN
    RAISE EXCEPTION '4: intents outlived their line';
  END IF;
END;
$test$;
ROLLBACK;
