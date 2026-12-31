-- onboarding_add_card_links (20261231120000): adds a visitor's links to one client or lead of the
-- org and keeps what the card has; a link already there, another org's card and signed-in users get
-- nothing. Synthetic rows; rolled back.
BEGIN;

DO $test$
DECLARE
  v_org uuid;
  v_other uuid;
  v_agency uuid;
  v_client uuid;
  v_links jsonb;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK links', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK links other', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO v_other;
  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_org, 'QA ROLLBACK links') RETURNING id INTO v_agency;
  INSERT INTO public.clients (tenant_id, agency_id, name, folder_links)
  VALUES (v_org, v_agency, 'QA ROLLBACK client', '[{"name": "שלנו", "url": "https://www.example.com/"}]')
  RETURNING id INTO v_client;

  PERFORM public.onboarding_add_card_links(v_org, p_client_id => v_client, p_links => '[
    {"name": "example.com", "url": "http://example.com"},
    {"name": "אינסטגרם", "url": "https://instagram.com/b"},
    {"name": "פייסבוק", "url": "https://facebook.com/a"},
    {"name": "פייסבוק", "url": "https://www.facebook.com/a/"}
  ]');
  SELECT folder_links INTO v_links FROM public.clients WHERE id = v_client;
  IF v_links IS DISTINCT FROM '[
    {"name": "שלנו", "url": "https://www.example.com/"},
    {"name": "אינסטגרם", "url": "https://instagram.com/b"},
    {"name": "פייסבוק", "url": "https://facebook.com/a"}
  ]'::jsonb THEN
    RAISE EXCEPTION 'links were not added after the card''s own, once each: %', v_links;
  END IF;

  PERFORM public.onboarding_add_card_links(v_other, p_client_id => v_client, p_links => '[
    {"name": "x", "url": "https://other-org.example"}
  ]');
  IF (SELECT folder_links FROM public.clients WHERE id = v_client) IS DISTINCT FROM v_links THEN
    RAISE EXCEPTION 'another org changed the card';
  END IF;

  BEGIN
    PERFORM public.onboarding_add_card_links(v_org, v_client, gen_random_uuid(), '[]');
    RAISE EXCEPTION 'two cards were accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;

  IF public.onboarding_merged_links('"text"', '[{"name": "x", "url": "https://x.example"}]')
     IS DISTINCT FROM '"text"'::jsonb
     OR public.onboarding_merged_links(NULL, '[]') IS DISTINCT FROM '[]'::jsonb THEN
    RAISE EXCEPTION 'a card value that is not a list was not kept';
  END IF;

  IF has_function_privilege('anon', 'public.onboarding_add_card_links(uuid,uuid,uuid,jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.onboarding_add_card_links(uuid,uuid,uuid,jsonb)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.onboarding_add_card_links(uuid,uuid,uuid,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'only the service role may add card links';
  END IF;
END
$test$;

ROLLBACK;
