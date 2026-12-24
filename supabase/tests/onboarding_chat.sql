-- Lilo's onboarding chat (20261222080000_onboarding_chat): visitors and members cannot read the
-- links, answers or messages, or call the turn claim; the claim finds a link only by its token
-- hash, records the visitor's message under the link's own org, and stops at done, expiry and the
-- turn limit; a link cannot point at another org's question set.
-- Synthetic tenants inside one transaction that is rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_org uuid;
  v_other uuid;
  v_set uuid;
  v_other_set uuid;
  v_lead uuid;
  v_link uuid;
  v_hash text := encode(sha256(convert_to('token-' || v_tag, 'UTF8')), 'hex');
  v_result jsonb;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK onboarding', 'qa-ob-org-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-ob-other-' || v_tag) RETURNING id INTO v_other;

  IF has_table_privilege('anon', 'public.onboarding_links', 'SELECT')
     OR has_table_privilege('authenticated', 'public.onboarding_links', 'SELECT')
     OR has_table_privilege('authenticated', 'public.onboarding_messages', 'SELECT')
     OR has_table_privilege('anon', 'public.onboarding_question_sets', 'SELECT')
     OR has_function_privilege('anon', 'public.onboarding_claim_turn(text, text, integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.onboarding_claim_turn(text, text, integer)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'onboarding chat must be service-only';
  END IF;

  INSERT INTO public.onboarding_question_sets (tenant_id, config)
  VALUES (v_org, '{"questions": [{"key": "pain", "text": "q"}]}') RETURNING id INTO v_set;
  INSERT INTO public.onboarding_question_sets (tenant_id, config)
  VALUES (v_other, '{"questions": [{"key": "pain", "text": "q"}]}') RETURNING id INTO v_other_set;
  INSERT INTO public.leads (company_name, tenant_id)
  VALUES ('QA ROLLBACK lead', v_org) RETURNING id INTO v_lead;

  -- A link cannot use another org's question set.
  BEGIN
    INSERT INTO public.onboarding_links (tenant_id, lead_id, question_set_id, token_hash)
    VALUES (v_org, v_lead, v_other_set, encode(sha256('x'::bytea), 'hex'));
    RAISE EXCEPTION 'link accepted another org''s question set';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  INSERT INTO public.onboarding_links (tenant_id, lead_id, question_set_id, token_hash)
  VALUES (v_org, v_lead, v_set, v_hash) RETURNING id INTO v_link;

  -- An unknown token finds nothing.
  v_result := public.onboarding_claim_turn(repeat('0', 64), 'hi', 5);
  IF v_result->>'status' <> 'not_found' THEN
    RAISE EXCEPTION 'unknown token: %', v_result;
  END IF;

  -- A turn is recorded under the link's org.
  v_result := public.onboarding_claim_turn(v_hash, 'שלום', 2);
  IF v_result->>'status' <> 'ok' OR (v_result->>'tenant_id')::uuid <> v_org
     OR (v_result->>'link_id')::uuid <> v_link THEN
    RAISE EXCEPTION 'first turn: %', v_result;
  END IF;
  IF (SELECT count(*) FROM public.onboarding_messages
      WHERE link_id = v_link AND tenant_id = v_org AND role = 'visitor') <> 1 THEN
    RAISE EXCEPTION 'visitor message not stored under the link org';
  END IF;

  -- The turn limit stops the chat.
  PERFORM public.onboarding_claim_turn(v_hash, 'two', 2);
  v_result := public.onboarding_claim_turn(v_hash, 'three', 2);
  IF v_result->>'status' <> 'turn_limit' THEN
    RAISE EXCEPTION 'turn limit: %', v_result;
  END IF;

  -- A finished link takes no more turns.
  UPDATE public.onboarding_links SET status = 'done' WHERE id = v_link;
  v_result := public.onboarding_claim_turn(v_hash, 'more', 50);
  IF v_result->>'status' <> 'done' THEN
    RAISE EXCEPTION 'done link: %', v_result;
  END IF;

  -- An expired link takes no turns.
  UPDATE public.onboarding_links SET status = 'open', expires_at = now() - interval '1 minute'
  WHERE id = v_link;
  v_result := public.onboarding_claim_turn(v_hash, 'late', 50);
  IF v_result->>'status' <> 'expired' THEN
    RAISE EXCEPTION 'expired link: %', v_result;
  END IF;
  IF (SELECT count(*) FROM public.onboarding_messages WHERE link_id = v_link) <> 2 THEN
    RAISE EXCEPTION 'refused turns must store nothing';
  END IF;
END
$test$;

ROLLBACK;
