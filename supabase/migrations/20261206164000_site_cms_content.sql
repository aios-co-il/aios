-- Site CMS, phase 4 (docs/site-cms-plan.md §3.3): where a site's content lives.
--
-- 1. site_sites: one row per site. The AIOS marketing site is the first.
-- 2. site_documents: one page, post, theme or chrome document, with a draft and
--    the published version. No seed: a site with no document renders the
--    defaults in supabase/functions/_shared/site/defaults/.
-- 3. site_document_revisions: every save, publish and rollback, for history.
-- 4. site_media and the public site-media bucket: files shown on site pages.
-- 5. user_can_edit_site: who edits a site. The tenant's owner, a holder of the
--    site_editor permission (user_permissions module) in that tenant, or a
--    super admin acting in that tenant.
-- 6. site_save_draft / site_publish / site_rollback: the only writes. Only the
--    service role executes them; the edge write module validates content
--    against the section schemas first and passes the actor explicitly.
--
-- Nobody but the service role reads or writes these tables: RLS is on with no
-- policy. The public site reads published content through site-feed.
--
-- No data changes; no trigger fires on an existing table.

CREATE TABLE public.site_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  key text NOT NULL CHECK (key ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_sites_tenant_key_key UNIQUE (tenant_id, key),
  -- Target of the tenant-checked foreign keys below.
  CONSTRAINT site_sites_id_tenant_key UNIQUE (id, tenant_id)
);

COMMENT ON TABLE public.site_sites IS
  'A site whose content is edited in AIOS (docs/site-cms-plan.md). The site app holds its id in an env var.';

CREATE TABLE public.site_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('page', 'post', 'theme', 'chrome')),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  draft jsonb NOT NULL CHECK (jsonb_typeof(draft) = 'object'),
  published jsonb CHECK (published IS NULL OR jsonb_typeof(published) = 'object'),
  -- Bumped by every save and rollback; a writer names the version it read.
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  published_version integer CHECK (published_version BETWEEN 1 AND version),
  published_at timestamptz,
  published_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  CONSTRAINT site_documents_site_fkey FOREIGN KEY (site_id, tenant_id)
    REFERENCES public.site_sites (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT site_documents_tenant_site_kind_slug_key UNIQUE (tenant_id, site_id, kind, slug),
  CONSTRAINT site_documents_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT site_documents_published_together CHECK (
    (published IS NULL) = (published_version IS NULL)
    AND (published IS NULL) = (published_at IS NULL)
  )
);

COMMENT ON TABLE public.site_documents IS
  'One page, post, theme or chrome document of a site: the draft being edited and the published content.';

-- Serves site-feed: the published documents of one site.
CREATE INDEX site_documents_site_published_idx
  ON public.site_documents (site_id) WHERE published IS NOT NULL;

CREATE TABLE public.site_document_revisions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  document_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  content jsonb NOT NULL,
  action text NOT NULL CHECK (action IN ('save', 'publish', 'rollback')),
  actor_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  actor_kind text NOT NULL CHECK (actor_kind IN ('user', 'claude', 'carmen')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_document_revisions_document_fkey FOREIGN KEY (document_id, tenant_id)
    REFERENCES public.site_documents (id, tenant_id) ON DELETE CASCADE,
  -- A version is saved once and published at most once.
  CONSTRAINT site_document_revisions_version_action_key
    UNIQUE (tenant_id, document_id, version, action)
);

COMMENT ON TABLE public.site_document_revisions IS
  'History of a site document: each save, publish and rollback, by whom.';

CREATE TABLE public.site_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  path text NOT NULL CHECK (path ~ '^[A-Za-z0-9][A-Za-z0-9/_.-]{0,254}$' AND path !~ '\.\.'),
  kind text NOT NULL CHECK (kind IN ('image', 'video')),
  alt text NOT NULL DEFAULT '' CHECK (char_length(alt) <= 300),
  width integer CHECK (width > 0),
  height integer CHECK (height > 0),
  uploaded_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_media_site_fkey FOREIGN KEY (site_id, tenant_id)
    REFERENCES public.site_sites (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT site_media_tenant_path_key UNIQUE (tenant_id, path)
);

COMMENT ON TABLE public.site_media IS
  'A file in the site-media bucket that site pages show.';

-- Serves the media gallery of one site.
CREATE INDEX site_media_site_idx ON public.site_media (site_id, created_at DESC);

-- RLS on with no policy: only the service role reaches these tables.
ALTER TABLE public.site_sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_document_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_media ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.site_sites, public.site_documents, public.site_document_revisions, public.site_media
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.site_sites, public.site_documents, public.site_document_revisions, public.site_media
  TO service_role;

-- Public bucket: every file in it appears on a public page (work-standard rule
-- 12 exception, CODING_STANDARDS.md). No storage.objects policy is added, so
-- only the service role writes. 15 MB matches the landing-page video limit.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'site-media',
  'site-media',
  true,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'video/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- Who edits a tenant's sites: its owner, a holder of site_editor in it, or a super admin acting in it.
CREATE FUNCTION public.user_can_edit_site(_user_id uuid, _tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  select exists (
      select 1
      from public.tenant_users tu
      where tu.user_id = _user_id
        and tu.tenant_id = _tenant_id
        and (
          tu.role = 'owner'
          or exists (
            select 1
            from public.user_permissions up
            where up.user_id = _user_id
              and up.tenant_id = _tenant_id
              and up.module = 'site_editor'
              and up.can_access
          )
        )
    )
    or (
      public.is_super_admin(_user_id)
      and public.get_user_tenant_id(_user_id) = _tenant_id
    )
$function$;

REVOKE ALL ON FUNCTION public.user_can_edit_site(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_can_edit_site(uuid, uuid) TO authenticated, service_role;

-- Refuses an actor who may not edit the tenant's sites, or an unknown actor kind.
CREATE FUNCTION public.site_assert_editor(_tenant_id uuid, _actor_id uuid, _actor_kind text)
RETURNS void
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF _actor_kind IS NULL OR _actor_kind NOT IN ('user', 'claude', 'carmen') THEN
    RAISE EXCEPTION 'site_invalid_actor_kind' USING ERRCODE = '22023';
  END IF;
  IF _actor_id IS NULL OR NOT public.user_can_edit_site(_actor_id, _tenant_id) THEN
    RAISE EXCEPTION 'site_forbidden' USING ERRCODE = '42501';
  END IF;
END
$function$;

REVOKE ALL ON FUNCTION public.site_assert_editor(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_assert_editor(uuid, uuid, text) TO service_role;

-- Saves a document's draft. Version 0 creates the document; otherwise the stored version must match.
CREATE FUNCTION public.site_save_draft(
  _tenant_id uuid,
  _site_id uuid,
  _kind text,
  _slug text,
  _content jsonb,
  _expected_version integer,
  _actor_id uuid,
  _actor_kind text
)
RETURNS public.site_documents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_doc public.site_documents;
BEGIN
  PERFORM public.site_assert_editor(_tenant_id, _actor_id, _actor_kind);

  IF NOT EXISTS (SELECT 1 FROM public.site_sites WHERE id = _site_id AND tenant_id = _tenant_id) THEN
    RAISE EXCEPTION 'site_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF _expected_version = 0 THEN
    INSERT INTO public.site_documents (tenant_id, site_id, kind, slug, draft, updated_by)
    VALUES (_tenant_id, _site_id, _kind, _slug, _content, _actor_id)
    ON CONFLICT (tenant_id, site_id, kind, slug) DO NOTHING
    RETURNING * INTO v_doc;

    IF v_doc.id IS NULL THEN
      RAISE EXCEPTION 'site_version_conflict' USING ERRCODE = '40001',
        HINT = 'The document already exists; read it and save again.';
    END IF;
  ELSE
    UPDATE public.site_documents
    SET draft = _content,
        version = version + 1,
        updated_at = now(),
        updated_by = _actor_id
    WHERE tenant_id = _tenant_id
      AND site_id = _site_id
      AND kind = _kind
      AND slug = _slug
      AND version = _expected_version
    RETURNING * INTO v_doc;

    IF v_doc.id IS NULL THEN
      PERFORM public.site_raise_missing_or_conflict(
        _tenant_id,
        (SELECT id FROM public.site_documents
         WHERE tenant_id = _tenant_id AND site_id = _site_id AND kind = _kind AND slug = _slug)
      );
    END IF;
  END IF;

  INSERT INTO public.site_document_revisions (tenant_id, document_id, version, content, action, actor_id, actor_kind)
  VALUES (_tenant_id, v_doc.id, v_doc.version, _content, 'save', _actor_id, _actor_kind);

  RETURN v_doc;
END
$function$;

-- Raises site_document_not_found when the document is not the tenant's, else site_version_conflict.
CREATE FUNCTION public.site_raise_missing_or_conflict(_tenant_id uuid, _document_id uuid)
RETURNS void
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF _document_id IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.site_documents WHERE id = _document_id AND tenant_id = _tenant_id) THEN
    RAISE EXCEPTION 'site_document_not_found' USING ERRCODE = 'P0002';
  END IF;
  RAISE EXCEPTION 'site_version_conflict' USING ERRCODE = '40001',
    HINT = 'Someone saved this document since you read it; read it and save again.';
END
$function$;

REVOKE ALL ON FUNCTION public.site_raise_missing_or_conflict(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_raise_missing_or_conflict(uuid, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.site_save_draft(uuid, uuid, text, text, jsonb, integer, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_save_draft(uuid, uuid, text, text, jsonb, integer, uuid, text)
  TO service_role;

-- Publishes the draft the actor read. Publishing an already published version changes nothing.
CREATE FUNCTION public.site_publish(
  _tenant_id uuid,
  _document_id uuid,
  _expected_version integer,
  _actor_id uuid,
  _actor_kind text
)
RETURNS public.site_documents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_doc public.site_documents;
BEGIN
  PERFORM public.site_assert_editor(_tenant_id, _actor_id, _actor_kind);

  SELECT * INTO v_doc
  FROM public.site_documents
  WHERE id = _document_id AND tenant_id = _tenant_id AND version = _expected_version
  FOR UPDATE;

  IF v_doc.id IS NULL THEN
    PERFORM public.site_raise_missing_or_conflict(_tenant_id, _document_id);
  END IF;

  IF v_doc.published_version = v_doc.version THEN
    RAISE NOTICE 'site_publish: document % version % is already published', v_doc.id, v_doc.version;
    RETURN v_doc;
  END IF;

  UPDATE public.site_documents
  SET published = draft,
      published_version = version,
      published_at = now(),
      published_by = _actor_id
  WHERE id = v_doc.id
  RETURNING * INTO v_doc;

  INSERT INTO public.site_document_revisions (tenant_id, document_id, version, content, action, actor_id, actor_kind)
  VALUES (_tenant_id, v_doc.id, v_doc.version, v_doc.published, 'publish', _actor_id, _actor_kind);

  RETURN v_doc;
END
$function$;

REVOKE ALL ON FUNCTION public.site_publish(uuid, uuid, integer, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_publish(uuid, uuid, integer, uuid, text) TO service_role;

-- Puts back a saved version as a new version, and publishes it: a rollback undoes what visitors see.
CREATE FUNCTION public.site_rollback(
  _tenant_id uuid,
  _document_id uuid,
  _to_version integer,
  _expected_version integer,
  _actor_id uuid,
  _actor_kind text
)
RETURNS public.site_documents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_doc public.site_documents;
  v_content jsonb;
BEGIN
  PERFORM public.site_assert_editor(_tenant_id, _actor_id, _actor_kind);

  SELECT * INTO v_doc
  FROM public.site_documents
  WHERE id = _document_id AND tenant_id = _tenant_id AND version = _expected_version
  FOR UPDATE;

  IF v_doc.id IS NULL THEN
    PERFORM public.site_raise_missing_or_conflict(_tenant_id, _document_id);
  END IF;

  -- The content of that version: what was saved as it, or what a rollback put back as it.
  SELECT r.content INTO v_content
  FROM public.site_document_revisions r
  WHERE r.tenant_id = _tenant_id
    AND r.document_id = _document_id
    AND r.version = _to_version
    AND r.action IN ('save', 'rollback');

  IF v_content IS NULL THEN
    RAISE EXCEPTION 'site_revision_not_found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.site_documents
  SET draft = v_content,
      published = v_content,
      version = version + 1,
      published_version = version + 1,
      published_at = now(),
      published_by = _actor_id,
      updated_at = now(),
      updated_by = _actor_id
  WHERE id = v_doc.id
  RETURNING * INTO v_doc;

  INSERT INTO public.site_document_revisions (tenant_id, document_id, version, content, action, actor_id, actor_kind)
  VALUES (_tenant_id, v_doc.id, v_doc.version, v_content, 'rollback', _actor_id, _actor_kind);

  RETURN v_doc;
END
$function$;

REVOKE ALL ON FUNCTION public.site_rollback(uuid, uuid, integer, integer, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_rollback(uuid, uuid, integer, integer, uuid, text) TO service_role;
