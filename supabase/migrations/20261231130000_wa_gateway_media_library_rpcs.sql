-- The gateway's media library (the Media tab) for AIOS's own server code.
--
-- wa_gateway is not exposed to the Data API, so carmen-tools-mcp reaches the library through
-- these functions: it registers a file it put in the public wa-gateway-media bucket, and lists
-- files with their links. A library belongs to one gateway user, as in the tab itself, so each
-- function takes the AIOS login and touches only that user's rows. One user can run several orgs, so
-- a file added here also keeps its org, and a list shows the asking org's files and the ones the
-- user uploaded in the tab, which name no org. Service role only.

ALTER TABLE wa_gateway.media_files
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants (id) ON DELETE CASCADE;

-- The gateway user of an AIOS login, or null when the login has none.
CREATE OR REPLACE FUNCTION public.wa_gateway_media_owner(p_auth_user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT owner.id FROM wa_gateway.users owner WHERE owner."authUserId" = p_auth_user_id;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_media_owner(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_media_owner(uuid) TO service_role;

-- Adds a stored file to the login's library and returns its id. The same file is added once:
-- a repeat returns the row it already has.
CREATE OR REPLACE FUNCTION public.wa_gateway_media_add(
  p_auth_user_id uuid,
  p_tenant_id uuid,
  p_name text,
  p_file_key text,
  p_url text,
  p_mime_type text,
  p_size integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_owner integer;
  v_id integer;
BEGIN
  -- The lock makes two calls for one file wait for each other.
  SELECT owner.id INTO v_owner
    FROM wa_gateway.users owner WHERE owner."authUserId" = p_auth_user_id FOR UPDATE;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'no gateway user for this login';
  END IF;
  IF p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'the org is missing';
  END IF;
  IF NOT starts_with(p_file_key, 'media/' || v_owner || '/') THEN
    RAISE EXCEPTION 'the file is not in this user''s folder';
  END IF;

  SELECT file.id INTO v_id
    FROM wa_gateway.media_files file
    WHERE file."userId" = v_owner AND file.tenant_id = p_tenant_id
      AND file."fileKey" = p_file_key;
  IF v_id IS NULL THEN
    INSERT INTO wa_gateway.media_files ("userId", tenant_id, "name", "fileKey", "url", "mimeType", "size")
      VALUES (v_owner, p_tenant_id, left(p_name, 255), p_file_key, p_url, p_mime_type, p_size)
      RETURNING id INTO v_id;
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_media_add(uuid, uuid, text, text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_media_add(uuid, uuid, text, text, text, text, integer) TO service_role;

-- The login's library, newest first; p_search keeps names that contain it.
CREATE OR REPLACE FUNCTION public.wa_gateway_media_list(
  p_auth_user_id uuid,
  p_tenant_id uuid,
  p_search text,
  p_limit integer
)
RETURNS TABLE (id integer, name text, url text, mime_type text, size integer, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT file.id, file."name"::text, file."url", file."mimeType"::text, file."size", file."createdAt"
  FROM wa_gateway.media_files file
  JOIN wa_gateway.users owner ON owner.id = file."userId"
  WHERE owner."authUserId" = p_auth_user_id
    AND (file.tenant_id = p_tenant_id OR file.tenant_id IS NULL)
    AND strpos(lower(file."name"), lower(p_search)) > 0
  ORDER BY file."createdAt" DESC, file.id DESC
  LIMIT least(greatest(p_limit, 1), 100);
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_media_list(uuid, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_media_list(uuid, uuid, text, integer) TO service_role;
