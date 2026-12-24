-- Public onboarding start (20261224190000_onboarding_public_start): onboarding_claim_public_link
-- opens links up to the per-IP hourly and per-org daily limits, counts only links that carry an
-- ip_hash, keeps orgs apart, and only the service role may call it. Rolled back.
BEGIN;

DO $test$
DECLARE
  v_org uuid := 'c1000000-0000-4000-8000-000000000001';
  v_other uuid := 'c1000000-0000-4000-8000-000000000002';
  v_set uuid;
  v_other_set uuid;
  v_ip text := repeat('a', 64);
  v_ip2 text := repeat('b', 64);
  v_status text;
BEGIN
  INSERT INTO public.tenants (id, name, slug) VALUES
    (v_org, 'QA public onboarding', 'qa-public-onboarding'),
    (v_other, 'QA other org', 'qa-public-onboarding-other');
  INSERT INTO public.onboarding_question_sets (tenant_id, config)
    VALUES (v_org, '{"questions": [{"key": "q", "text": "שאלה"}]}') RETURNING id INTO v_set;
  INSERT INTO public.onboarding_question_sets (tenant_id, config)
    VALUES (v_other, '{"questions": [{"key": "q", "text": "שאלה"}]}') RETURNING id INTO v_other_set;

  -- Card links (no ip_hash) never count.
  INSERT INTO public.onboarding_links (tenant_id, question_set_id, token_hash)
    SELECT v_org, v_set, md5(g::text) || md5((g + 1000)::text) FROM generate_series(1, 5) g;

  FOR i IN 1..2 LOOP
    v_status := public.onboarding_claim_public_link(
      v_org, v_set, md5('ok' || i) || md5('x' || i), v_ip, 2, 3);
    IF v_status IS DISTINCT FROM 'ok' THEN
      RAISE EXCEPTION 'claim % should open a link, got %', i, v_status;
    END IF;
  END LOOP;

  v_status := public.onboarding_claim_public_link(
    v_org, v_set, md5('ip3') || md5('y'), v_ip, 2, 3);
  IF v_status IS DISTINCT FROM 'ip_limit' THEN
    RAISE EXCEPTION 'third link from one IP should be ip_limit, got %', v_status;
  END IF;

  -- Another org's links don't count toward this org.
  v_status := public.onboarding_claim_public_link(
    v_other, v_other_set, md5('other') || md5('z'), v_ip, 2, 3);
  IF v_status IS DISTINCT FROM 'ok' THEN
    RAISE EXCEPTION 'other org should be separate, got %', v_status;
  END IF;

  v_status := public.onboarding_claim_public_link(
    v_org, v_set, md5('ip2a') || md5('w'), v_ip2, 2, 3);
  IF v_status IS DISTINCT FROM 'ok' THEN
    RAISE EXCEPTION 'second IP should open a link, got %', v_status;
  END IF;
  v_status := public.onboarding_claim_public_link(
    v_org, v_set, md5('ip2b') || md5('v'), v_ip2, 2, 3);
  IF v_status IS DISTINCT FROM 'daily_limit' THEN
    RAISE EXCEPTION 'fourth public link of the org should be daily_limit, got %', v_status;
  END IF;

  IF (SELECT count(*) FROM public.onboarding_links
      WHERE tenant_id = v_org AND ip_hash IS NOT NULL) IS DISTINCT FROM 3::bigint THEN
    RAISE EXCEPTION 'expected 3 public links in the org';
  END IF;

  IF has_function_privilege('anon',
       'public.onboarding_claim_public_link(uuid, uuid, text, text, integer, integer)', 'EXECUTE')
     OR has_function_privilege('authenticated',
       'public.onboarding_claim_public_link(uuid, uuid, text, text, integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'only the service role may claim public links';
  END IF;
END
$test$;

ROLLBACK;
