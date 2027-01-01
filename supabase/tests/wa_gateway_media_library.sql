-- Media library RPCs: service role only, one user's and org's rows only, a file added once.
-- Uses synthetic rows only and rolls back every write.
BEGIN;
CREATE TEMP TABLE wa_gateway_media_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO wa_gateway_media_results
SELECT signature || ' is service_role only',
  NOT has_function_privilege('anon', signature, 'EXECUTE')
  AND NOT has_function_privilege('authenticated', signature, 'EXECUTE')
  AND has_function_privilege('service_role', signature, 'EXECUTE')
FROM unnest(ARRAY[
  'public.wa_gateway_media_owner(uuid)',
  'public.wa_gateway_media_add(uuid, uuid, text, text, text, text, integer)',
  'public.wa_gateway_media_list(uuid, uuid, text, integer)'
]) signature;

DO $behavior$
DECLARE
  login_a uuid := gen_random_uuid();
  login_b uuid := gen_random_uuid();
  org_a uuid;
  org_b uuid;
  owner_a integer;
  owner_b integer;
  first_id integer;
  key_a text;
  refused boolean := false;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA media A', 'qa-media-a-' || login_a) RETURNING id INTO org_a;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA media B', 'qa-media-b-' || login_b) RETURNING id INTO org_b;
  INSERT INTO auth.users (id, email) VALUES
    (login_a, 'qa-media-a-' || login_a || '@example.com'),
    (login_b, 'qa-media-b-' || login_b || '@example.com');
  INSERT INTO wa_gateway.users ("openId", "authUserId")
    VALUES ('qa-media-' || login_a, login_a) RETURNING id INTO owner_a;
  INSERT INTO wa_gateway.users ("openId", "authUserId")
    VALUES ('qa-media-' || login_b, login_b) RETURNING id INTO owner_b;
  key_a := 'media/' || owner_a || '/x/clip.mp4';

  first_id := public.wa_gateway_media_add(login_a, org_a, 'Clip 100%', key_a, 'https://example.com/clip.mp4', 'video/mp4', 5);

  INSERT INTO wa_gateway_media_results VALUES
    ('the login gives its own gateway user', public.wa_gateway_media_owner(login_a) = owner_a),
    ('an unknown login gives none', public.wa_gateway_media_owner(gen_random_uuid()) IS NULL),
    ('the same file is added once',
      public.wa_gateway_media_add(login_a, org_a, 'again', key_a, 'https://example.com/clip.mp4', 'video/mp4', 5) = first_id
      AND (SELECT count(*) = 1 FROM wa_gateway.media_files WHERE "userId" = owner_a)),
    ('the owner sees the file and its link',
      (SELECT url = 'https://example.com/clip.mp4' FROM public.wa_gateway_media_list(login_a, org_a, '', 10))),
    ('the search is by plain text',
      EXISTS (SELECT 1 FROM public.wa_gateway_media_list(login_a, org_a, '100%', 10))
      AND NOT EXISTS (SELECT 1 FROM public.wa_gateway_media_list(login_a, org_a, 'c_ip', 10))),
    ('the same user in another org does not see it',
      NOT EXISTS (SELECT 1 FROM public.wa_gateway_media_list(login_a, org_b, '', 10))),
    ('another login sees nothing',
      NOT EXISTS (SELECT 1 FROM public.wa_gateway_media_list(login_b, org_a, '', 10)));

  INSERT INTO wa_gateway.media_files ("userId", "name", "fileKey", "url", "mimeType")
    VALUES (owner_a, 'from the tab', 'media/tab.mp4', 'https://example.com/tab.mp4', 'video/mp4');
  INSERT INTO wa_gateway_media_results VALUES
    ('a file from the tab, which names no org, shows in each org of its user',
      EXISTS (SELECT 1 FROM public.wa_gateway_media_list(login_a, org_b, 'tab', 10)));

  BEGIN
    PERFORM public.wa_gateway_media_add(login_b, org_b, 'theirs', key_a, 'https://example.com/clip.mp4', 'video/mp4', 5);
  EXCEPTION WHEN raise_exception THEN
    refused := true;
  END;
  INSERT INTO wa_gateway_media_results VALUES
    ('a file in another user''s folder is refused', refused);
END
$behavior$;

DO $test$
DECLARE
  v_failed text;
BEGIN
  SELECT string_agg(test, '; ') INTO v_failed
    FROM wa_gateway_media_results WHERE passed IS NOT TRUE;
  IF v_failed IS NOT NULL THEN
    RAISE EXCEPTION 'wa_gateway_media_library failed: %', v_failed;
  END IF;
END
$test$;

ROLLBACK;
