-- The voice agents of orgs on their own keys (20261231140000_org_voice_agents): a super admin reads
-- them, an org's own owner does not, and no client writes them. The test's own users and tenant,
-- and a full rollback.
BEGIN;
DO $test$
DECLARE
  owner_a uuid := gen_random_uuid(); admin uuid := gen_random_uuid();
  t_a uuid; who uuid;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-voice-' || u || '@example.invalid' FROM unnest(ARRAY[owner_a, admin]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK A', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO t_a;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (t_a, owner_a, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (owner_a, 'owner', t_a), (admin, 'super_admin', NULL);
  INSERT INTO public.org_voice_agents (tenant_id, agent_id) VALUES (t_a, 'agent_test');

  FOREACH who IN ARRAY ARRAY[owner_a, admin] LOOP
    PERFORM set_config('request.jwt.claim.sub', who::text, true);
    SET LOCAL ROLE authenticated;
    IF EXISTS (SELECT 1 FROM public.org_voice_agents WHERE tenant_id = t_a) IS DISTINCT FROM (who = admin) THEN
      RAISE EXCEPTION 'Exactly a super admin should read an org''s voice agent';
    END IF;
    BEGIN
      UPDATE public.org_voice_agents SET agent_id = 'agent_other' WHERE tenant_id = t_a;
      RAISE EXCEPTION 'A client can change which agent takes an org''s calls';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      INSERT INTO public.org_voice_agents (tenant_id, agent_id) VALUES (t_a, 'agent_other');
      RAISE EXCEPTION 'A client can add a voice agent';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    RESET ROLE;
  END LOOP;

  SET LOCAL ROLE anon;
  BEGIN
    PERFORM 1 FROM public.org_voice_agents;
    RAISE EXCEPTION 'Anyone can read the orgs'' voice agents';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END;
$test$;
ROLLBACK;
