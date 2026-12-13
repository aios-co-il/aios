-- AIOS × Claude stage 1 (20261211213000_claude_byo_mcp_tokens): a connector token resolves to
-- its own org and user only while the org switch is on, the link is enabled, the token is not
-- revoked and the user is a member; the table and functions are service-role only.
-- Synthetic data in one rolled-back transaction.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_user uuid := gen_random_uuid();
  v_t1 uuid;
  v_t2 uuid;
  v_link1 uuid;
  v_link2 uuid;
  v_token1 text;
  v_token2 text;
  v_hash text;
  v_row record;
  v_n integer;
  v_failed boolean;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_user, 'qa-claude-mcp-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug) VALUES ('QA mcp A ' || v_tag, 'qa-mcp-a-' || v_tag) RETURNING id INTO v_t1;
  INSERT INTO public.tenants (name, slug) VALUES ('QA mcp B ' || v_tag, 'qa-mcp-b-' || v_tag) RETURNING id INTO v_t2;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_t1, v_user, 'member');
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_t2, v_user, 'member');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_t1, true), (v_t2, true);
  INSERT INTO public.tenant_claude_links (tenant_id, user_id, label, fire_url_secret, fire_token_secret)
  VALUES (v_t1, v_user, 'a', 'claude_fire_url_qa_a', 'claude_fire_token_qa_a') RETURNING id INTO v_link1;
  INSERT INTO public.tenant_claude_links (tenant_id, user_id, label, fire_url_secret, fire_token_secret)
  VALUES (v_t2, v_user, 'b', 'claude_fire_url_qa_b', 'claude_fire_token_qa_b') RETURNING id INTO v_link2;

  v_token1 := public.claude_mcp_token_issue(v_link1, 'qa');
  v_token2 := public.claude_mcp_token_issue(v_link2, 'qa', 'write');
  v_hash := encode(sha256(convert_to(v_token1, 'UTF8')), 'hex');

  -- Each token resolves to its own org only.
  SELECT * INTO v_row FROM public.claude_mcp_token_resolve(v_hash);
  IF v_row.tenant_id IS DISTINCT FROM v_t1 OR v_row.link_id IS DISTINCT FROM v_link1 THEN
    RAISE EXCEPTION 'token 1 did not resolve to org A';
  END IF;
  IF v_row.scope IS DISTINCT FROM 'read' THEN
    RAISE EXCEPTION 'token 1 did not default to read scope';
  END IF;
  SELECT * INTO v_row FROM public.claude_mcp_token_resolve(encode(sha256(convert_to(v_token2, 'UTF8')), 'hex'));
  IF v_row.tenant_id IS DISTINCT FROM v_t2 OR v_row.scope IS DISTINCT FROM 'write' THEN
    RAISE EXCEPTION 'token 2 did not resolve to org B with write scope';
  END IF;

  -- An unknown scope is refused.
  v_failed := false;
  BEGIN
    PERFORM public.claude_mcp_token_issue(v_link1, 'qa', 'admin');
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'issued a token with an unknown scope'; END IF;

  -- The plaintext is never stored.
  SELECT count(*) INTO v_n FROM public.tenant_claude_mcp_tokens WHERE token_hash = v_token1;
  IF v_n <> 0 THEN RAISE EXCEPTION 'plaintext token stored'; END IF;

  -- An unknown hash resolves to nothing.
  SELECT count(*) INTO v_n FROM public.claude_mcp_token_resolve(repeat('0', 64));
  IF v_n <> 0 THEN RAISE EXCEPTION 'unknown hash resolved'; END IF;

  -- Switch off: refuses.
  UPDATE public.tenant_claude_settings SET claude_byo_enabled = false WHERE tenant_id = v_t1;
  SELECT count(*) INTO v_n FROM public.claude_mcp_token_resolve(v_hash);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved with the switch off'; END IF;
  UPDATE public.tenant_claude_settings SET claude_byo_enabled = true WHERE tenant_id = v_t1;

  -- Disabled link: refuses.
  UPDATE public.tenant_claude_links SET status = 'disabled' WHERE id = v_link1;
  SELECT count(*) INTO v_n FROM public.claude_mcp_token_resolve(v_hash);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved with the link disabled'; END IF;
  UPDATE public.tenant_claude_links SET status = 'active' WHERE id = v_link1;

  -- User left the org: refuses.
  DELETE FROM public.tenant_users WHERE tenant_id = v_t1 AND user_id = v_user;
  SELECT count(*) INTO v_n FROM public.claude_mcp_token_resolve(v_hash);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved after the user left the org'; END IF;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_t1, v_user, 'member');
  SELECT count(*) INTO v_n FROM public.claude_mcp_token_resolve(v_hash);
  IF v_n <> 1 THEN RAISE EXCEPTION 'did not resolve after rejoining'; END IF;

  -- Revoked: refuses.
  PERFORM public.claude_mcp_token_revoke((SELECT id FROM public.tenant_claude_mcp_tokens WHERE token_hash = v_hash));
  SELECT count(*) INTO v_n FROM public.claude_mcp_token_resolve(v_hash);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved after revoke'; END IF;

  -- Service role only.
  IF has_function_privilege('authenticated', 'public.claude_mcp_token_resolve(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claude_mcp_token_issue(uuid,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claude_mcp_token_revoke(uuid)', 'EXECUTE')
     OR has_table_privilege('authenticated', 'public.tenant_claude_mcp_tokens', 'SELECT') THEN
    RAISE EXCEPTION 'token objects are reachable by authenticated or anon';
  END IF;

  RAISE NOTICE 'claude_byo_mcp_tokens: ok';
END;
$test$;

ROLLBACK;
