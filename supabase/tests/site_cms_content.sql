-- Site CMS content (20261206164000_site_cms_content, 20261206170000_site_preview_tokens):
-- who may edit a site, and
-- what the write RPCs do. anon and authenticated read no table and execute no
-- write RPC; user_can_edit_site is true for the tenant's owner, a holder of
-- site_editor in that tenant, and a super admin acting in it, and false for a
-- plain member, a holder of site_editor elsewhere and an outsider. A save names
-- the version it read, publishing copies the draft, and a rollback puts back
-- and publishes an older version. Synthetic users and tenants inside one
-- transaction that is rolled back.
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
  v_editor uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_other_editor uuid := gen_random_uuid();
  v_super uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_site uuid;
  v_other_site uuid;
  v_doc public.site_documents;
  v_count integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-site-cms-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_editor, v_member, v_other_editor, v_super]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK site own', 'qa-site-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK site other', 'qa-site-other-' || v_tag) RETURNING id INTO v_other;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_own, v_editor, 'member'),
    (v_own, v_member, 'member'),
    (v_other, v_other_editor, 'member');
  INSERT INTO public.user_permissions (user_id, tenant_id, module, can_access) VALUES
    (v_editor, v_own, 'site_editor', true),
    (v_member, v_own, 'site_editor', false),
    (v_other_editor, v_other, 'site_editor', true);
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_super, 'super_admin', NULL);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (v_super, v_own);

  INSERT INTO public.site_sites (tenant_id, key) VALUES (v_own, 'aios') RETURNING id INTO v_site;
  INSERT INTO public.site_sites (tenant_id, key) VALUES (v_other, 'aios') RETURNING id INTO v_other_site;

  -- Who may edit.
  IF NOT public.user_can_edit_site(v_owner, v_own) THEN
    RAISE EXCEPTION 'user_can_edit_site: the tenant owner must edit';
  END IF;
  IF NOT public.user_can_edit_site(v_editor, v_own) THEN
    RAISE EXCEPTION 'user_can_edit_site: a site_editor holder must edit';
  END IF;
  IF NOT public.user_can_edit_site(v_super, v_own) THEN
    RAISE EXCEPTION 'user_can_edit_site: a super admin acting in the tenant must edit';
  END IF;
  IF public.user_can_edit_site(v_super, v_other) THEN
    RAISE EXCEPTION 'user_can_edit_site: a super admin must not edit a tenant they do not act in';
  END IF;
  IF public.user_can_edit_site(v_member, v_own) THEN
    RAISE EXCEPTION 'user_can_edit_site: a member whose site_editor is off must not edit';
  END IF;
  IF public.user_can_edit_site(v_other_editor, v_own) THEN
    RAISE EXCEPTION 'user_can_edit_site: an editor of another tenant must not edit';
  END IF;
  IF public.user_can_edit_site(v_owner, v_other) THEN
    RAISE EXCEPTION 'user_can_edit_site: an owner must not edit another tenant';
  END IF;

  -- The first save creates the document as version 1, with a revision.
  v_doc := public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"one"}', 0, v_editor, 'user');
  IF v_doc.version <> 1 OR v_doc.published IS NOT NULL OR v_doc.updated_by <> v_editor THEN
    RAISE EXCEPTION 'save: the first save must create an unpublished version 1 (got %)', v_doc;
  END IF;

  -- Creating it again, or saving over a version nobody holds, is a conflict.
  BEGIN
    PERFORM public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"x"}', 0, v_editor, 'user');
    RAISE EXCEPTION 'save: creating an existing document must conflict';
  EXCEPTION WHEN serialization_failure THEN NULL;
  END;
  BEGIN
    PERFORM public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"x"}', 7, v_editor, 'user');
    RAISE EXCEPTION 'save: a stale expected version must conflict';
  EXCEPTION WHEN serialization_failure THEN NULL;
  END;
  BEGIN
    PERFORM public.site_save_draft(v_own, v_site, 'page', 'missing', '{"t":"x"}', 1, v_editor, 'user');
    RAISE EXCEPTION 'save: saving a document that does not exist must say so';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;

  -- Who may not write, and where.
  BEGIN
    PERFORM public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"x"}', 1, v_member, 'user');
    RAISE EXCEPTION 'save: a member without site_editor must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"x"}', 1, v_other_editor, 'claude');
    RAISE EXCEPTION 'save: an editor of another tenant must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.site_save_draft(v_other, v_site, 'page', 'home', '{"t":"x"}', 0, v_other_editor, 'user');
    RAISE EXCEPTION 'save: another tenant''s site must be refused';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;
  BEGIN
    PERFORM public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"x"}', 1, v_editor, 'robot');
    RAISE EXCEPTION 'save: an unknown actor kind must be refused';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.site_publish(v_other, v_doc.id, 1, v_other_editor, 'user');
    RAISE EXCEPTION 'publish: another tenant''s document must be refused';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;

  -- Save, publish, save again: visitors keep the published version.
  v_doc := public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"two"}', 1, v_editor, 'carmen');
  v_doc := public.site_publish(v_own, v_doc.id, 2, v_owner, 'user');
  IF v_doc.published <> '{"t":"two"}' OR v_doc.published_version <> 2 OR v_doc.published_by <> v_owner THEN
    RAISE EXCEPTION 'publish: must publish the draft at version 2 (got %)', v_doc;
  END IF;
  BEGIN
    PERFORM public.site_publish(v_own, v_doc.id, 1, v_owner, 'user');
    RAISE EXCEPTION 'publish: a stale expected version must conflict';
  EXCEPTION WHEN serialization_failure THEN NULL;
  END;
  v_doc := public.site_publish(v_own, v_doc.id, 2, v_owner, 'user');
  v_doc := public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"three"}', 2, v_super, 'user');
  IF v_doc.version <> 3 OR v_doc.published <> '{"t":"two"}' THEN
    RAISE EXCEPTION 'save: a later save must leave the published content (got %)', v_doc;
  END IF;

  -- Rollback to version 1 publishes it as version 4.
  v_doc := public.site_rollback(v_own, v_doc.id, 1, 3, v_editor, 'claude');
  IF v_doc.version <> 4 OR v_doc.published_version <> 4
    OR v_doc.draft <> '{"t":"one"}' OR v_doc.published <> '{"t":"one"}' THEN
    RAISE EXCEPTION 'rollback: must put back and publish version 1 as version 4 (got %)', v_doc;
  END IF;
  BEGIN
    PERFORM public.site_rollback(v_own, v_doc.id, 99, 4, v_editor, 'user');
    RAISE EXCEPTION 'rollback: an unknown version must say so';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;

  -- History: three saves, one publish (the repeat added none), one rollback.
  SELECT count(*) INTO v_count FROM public.site_document_revisions WHERE document_id = v_doc.id;
  IF v_count <> 5 THEN
    RAISE EXCEPTION 'revisions: expected 5 rows, got %', v_count;
  END IF;

  -- Signed in, even as the owner, nothing is readable or executable.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM 1 FROM public.site_documents;
    RAISE EXCEPTION 'authenticated: site_documents must not be readable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM 1 FROM public.site_preview_tokens;
    RAISE EXCEPTION 'authenticated: site_preview_tokens must not be readable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.site_save_draft(v_own, v_site, 'page', 'home', '{"t":"x"}', 4, v_owner, 'user');
    RAISE EXCEPTION 'authenticated: site_save_draft must not be executable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.site_publish(v_own, v_doc.id, 4, v_owner, 'user');
    RAISE EXCEPTION 'authenticated: site_publish must not be executable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  SET LOCAL ROLE anon;
  BEGIN
    PERFORM 1 FROM public.site_sites;
    RAISE EXCEPTION 'anon: site_sites must not be readable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.user_can_edit_site(v_owner, v_own);
    RAISE EXCEPTION 'anon: user_can_edit_site must not be executable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.site_rollback(v_own, v_doc.id, 1, 4, v_owner, 'user');
    RAISE EXCEPTION 'anon: site_rollback must not be executable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END
$test$;

ROLLBACK;
