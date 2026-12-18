-- github_agent_approval_grants migration: table grants and approval-queue read scope.
BEGIN;

CREATE TEMP TABLE github_agent_approval_grant_results (
  test text,
  passed boolean
) ON COMMIT DROP;

INSERT INTO github_agent_approval_grant_results
SELECT 'authenticated cannot insert agent_action_log',
  NOT has_table_privilege('authenticated', 'public.agent_action_log', 'INSERT');

INSERT INTO github_agent_approval_grant_results
SELECT 'authenticated cannot update agent_action_log',
  NOT has_table_privilege('authenticated', 'public.agent_action_log', 'UPDATE');

INSERT INTO github_agent_approval_grant_results
SELECT 'authenticated can select agent_action_log',
  has_table_privilege('authenticated', 'public.agent_action_log', 'SELECT');

INSERT INTO github_agent_approval_grant_results
SELECT 'anon cannot insert agent_action_log',
  NOT has_table_privilege('anon', 'public.agent_action_log', 'INSERT');

INSERT INTO github_agent_approval_grant_results
SELECT 'anon cannot execute is_super_admin',
  NOT has_function_privilege('anon', 'public.is_super_admin(uuid)', 'EXECUTE');

DO $rls$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_approval uuid := gen_random_uuid();
  v_total bigint;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-github-agent-grants-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_member]) AS u;

  INSERT INTO public.tenants (id, name, slug)
  VALUES (v_tenant, 'QA github-agent grants', 'qa-github-agent-grants-' || v_tag);

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_tenant, v_owner, 'owner'),
    (v_tenant, v_member, 'member');

  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_tenant),
    (v_member, 'campaigner', v_tenant);

  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_tenant),
    (v_member, v_tenant);

  INSERT INTO public.agent_approval_queue (id, tenant_id, action_type, title)
  VALUES (v_approval, v_tenant, 'qa', 'pending item');

  PERFORM set_config('request.jwt.claim.sub', v_member::text, true);
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_member, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_total FROM public.agent_approval_queue;
  IF v_total <> 0 THEN
    RAISE EXCEPTION 'member: must not read the approval queue (saw %)', v_total;
  END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', v_owner::text, true);
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_total FROM public.agent_approval_queue WHERE tenant_id = v_tenant;
  IF v_total <> 1 THEN
    RAISE EXCEPTION 'owner: must read the tenant queue (saw %)', v_total;
  END IF;
  RESET ROLE;
END;
$rls$;

DO $assert$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM github_agent_approval_grant_results WHERE NOT passed;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'github_agent_approval_grants: % failing grant check(s)', v_fail;
  END IF;
END;
$assert$;

ROLLBACK;