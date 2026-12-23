-- AI usage summary (20261223140000_ai_usage_summary): an org admin sees only their org's
-- usage, Carmen's agent turns included; a plain member is refused; a super admin sees every
-- org and the rows without a tenant. Synthetic users and orgs in one rolled-back transaction.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_admin uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_super uuid := gen_random_uuid();
  v_own uuid;
  v_foreign uuid;
  v_calls bigint;
  v_cost numeric;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-ai-usage-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_admin, v_member, v_super]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-usage-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK foreign', 'qa-usage-foreign-' || v_tag) RETURNING id INTO v_foreign;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_admin, 'admin'),
    (v_own, v_member, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_super, 'super_admin', NULL);

  INSERT INTO public.ai_usage_log (tenant_id, source, model, cost_usd) VALUES
    (v_own, 'qa-' || v_tag, 'm-own', 0.10),
    (v_foreign, 'qa-' || v_tag, 'm-foreign', 0.20),
    (NULL, 'qa-' || v_tag, 'm-system', 0.40);
  INSERT INTO public.agent_action_log (tenant_id, action_type, action_details, model, cost_usd)
  VALUES (v_own, 'agent_turn', jsonb_build_object('surface', 'qa-' || v_tag), 'm-agent', 1.00);

  -- The org admin sees their org's log row and agent turn, never the other org's or the system's.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  SELECT sum(s.calls), sum(s.cost_usd) INTO v_calls, v_cost
  FROM public.ai_usage_summary(7) s
  WHERE s.source IN ('qa-' || v_tag, 'carmen:qa-' || v_tag);
  RESET ROLE;
  IF v_calls IS DISTINCT FROM 2 OR v_cost IS DISTINCT FROM 1.10 THEN
    RAISE EXCEPTION 'org admin: expected 2 calls / 1.10, got % / %', v_calls, v_cost;
  END IF;

  -- A plain member is refused.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM * FROM public.ai_usage_summary(7);
    RAISE EXCEPTION 'member: ai_usage_summary must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- The super admin sees every org and the rows without a tenant.
  PERFORM pg_temp.qa_sign_in(v_super);
  SET LOCAL ROLE authenticated;
  SELECT sum(s.calls), sum(s.cost_usd) INTO v_calls, v_cost
  FROM public.ai_usage_summary(7) s
  WHERE s.source IN ('qa-' || v_tag, 'carmen:qa-' || v_tag);
  RESET ROLE;
  IF v_calls IS DISTINCT FROM 4 OR v_cost IS DISTINCT FROM 1.70 THEN
    RAISE EXCEPTION 'super admin: expected 4 calls / 1.70, got % / %', v_calls, v_cost;
  END IF;
END;
$test$;

ROLLBACK;
