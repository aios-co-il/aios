-- The org's "send only with approval" switch (20261222090000_tenant_agent_approval_settings):
-- members read their org's switch, only owners save it, nobody reaches another
-- org's, and an org created after the migration has no row (= on). Synthetic
-- users and tenants inside one transaction that is rolled back.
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
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_rows integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-agent-approval-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_member, v_outsider]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-aa-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-aa-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_own, v_member, 'member'),
    (v_other, v_outsider, 'owner');

  -- A new org has no row, which the agent reads as "approval required".
  SELECT count(*) INTO v_rows FROM public.tenant_agent_approval_settings
  WHERE tenant_id IN (v_own, v_other);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'new org: must start with no row, found %', v_rows;
  END IF;
  INSERT INTO public.tenant_agent_approval_settings (tenant_id) VALUES (v_other);
  -- The own-Claude switch starts on, the follow-up switch off.
  PERFORM 1 FROM public.tenant_agent_approval_settings
  WHERE tenant_id = v_other AND own_claude_requires_approval
    AND NOT follow_ups_require_approval;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'new row: only a member''s own Claude must wait for approval';
  END IF;

  -- The owner turns the switch off, then on again, as the screen's upsert does.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.tenant_agent_approval_settings (tenant_id, outbound_requires_approval)
  VALUES (v_own, false);
  INSERT INTO public.tenant_agent_approval_settings (tenant_id, outbound_requires_approval)
  VALUES (v_own, true)
  ON CONFLICT (tenant_id) DO UPDATE
    SET outbound_requires_approval = excluded.outbound_requires_approval;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'owner: saving their org''s switch must change one row';
  END IF;
  -- Turning off the own-Claude switch leaves the other one as it was.
  INSERT INTO public.tenant_agent_approval_settings (tenant_id, own_claude_requires_approval)
  VALUES (v_own, false)
  ON CONFLICT (tenant_id) DO UPDATE
    SET own_claude_requires_approval = excluded.own_claude_requires_approval;
  PERFORM 1 FROM public.tenant_agent_approval_settings
  WHERE tenant_id = v_own AND outbound_requires_approval AND NOT own_claude_requires_approval;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'owner: saving one switch must not change the other';
  END IF;
  BEGIN
    DELETE FROM public.tenant_agent_approval_settings WHERE tenant_id = v_own;
    RAISE EXCEPTION 'owner: deleting the switch must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- A member reads the switch but cannot turn it off.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_agent_approval_settings;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: must read exactly their org''s switch, saw %', v_rows;
  END IF;
  UPDATE public.tenant_agent_approval_settings
  SET outbound_requires_approval = false, own_claude_requires_approval = false
  WHERE tenant_id = v_own;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'member: turning the switch off must be refused';
  END IF;
  RESET ROLE;

  -- The owner of one org neither sees nor changes another org's switch.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_agent_approval_settings
  WHERE tenant_id = v_other;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'owner: another org''s switch must be hidden';
  END IF;
  UPDATE public.tenant_agent_approval_settings
  SET outbound_requires_approval = false, own_claude_requires_approval = false
  WHERE tenant_id = v_other;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'owner: changing another org''s switch must be refused';
  END IF;
  RESET ROLE;

  -- anon gets nothing.
  PERFORM set_config('request.jwt.claims', '', true);
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM 1 FROM public.tenant_agent_approval_settings;
    RAISE EXCEPTION 'anon: reading the switch must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END
$test$;
SELECT 'Agent approval switch: owner saves, member reads, other org hidden, anon refused' AS result;
ROLLBACK;
