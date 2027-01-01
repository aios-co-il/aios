-- Warns before a client is opened twice.
--
-- A campaigner sees only the clients assigned to them, so a client a colleague
-- opened looks missing and gets opened again. The add-client screens and
-- Carmen's create_client ask these two functions first.
--
-- Who sees which client does not change: find_similar_clients runs under the
-- caller's RLS, and similar_client_exists says only that there is another one.

-- Clients of one organization with the same name, phone or email, as far as the caller may read them.
CREATE OR REPLACE FUNCTION public.find_similar_clients(
  p_tenant_id uuid,
  p_name text,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL
) RETURNS TABLE (id uuid, name text, agency_name text, status public.client_status)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $$
  WITH wanted AS (
    SELECT
      -- Spaces, punctuation and Hebrew quote marks do not tell two names apart.
      nullif(regexp_replace(lower(p_name), '[[:space:][:punct:]״׳]+', '', 'g'), '') AS name_key,
      public.broadcast_normalize_phone(p_phone) AS phone_key,
      nullif(lower(btrim(p_email)), '') AS email_key
  )
  SELECT c.id, c.name, a.name, c.status
  FROM wanted AS w
  JOIN public.clients AS c ON c.tenant_id = p_tenant_id
  LEFT JOIN public.agencies AS a ON a.id = c.agency_id
  WHERE regexp_replace(lower(c.name), '[[:space:][:punct:]״׳]+', '', 'g') = w.name_key
    -- A short number is a placeholder, not a phone.
    OR (length(w.phone_key) >= 10 AND public.broadcast_normalize_phone(c.phone) = w.phone_key)
    OR lower(btrim(c.email)) = w.email_key
  ORDER BY c.created_at;
$$;

REVOKE ALL ON FUNCTION public.find_similar_clients(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_similar_clients(uuid, text, text, text) TO authenticated, service_role;

-- Whether the organization has a similar client besides p_known, the ones the
-- caller can read. Answers only a person who may open clients there, with no
-- detail of the client.
CREATE OR REPLACE FUNCTION public.similar_client_exists(
  p_tenant_id uuid,
  p_name text,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL,
  p_known uuid[] DEFAULT ARRAY[]::uuid[]
) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  -- The roles create_client_with_assignment accepts.
  IF v_user_id IS NULL OR NOT (
    public.is_super_admin(v_user_id)
    OR (
      p_tenant_id = public.get_user_tenant_id(v_user_id)
      AND (
        public.has_role(v_user_id, 'owner'::app_role)
        OR public.has_role(v_user_id, 'team_manager'::app_role)
        OR public.has_role(v_user_id, 'sales_person'::app_role)
        OR public.has_role(v_user_id, 'campaigner'::app_role)
        OR public.has_role(v_user_id, 'seo'::app_role)
      )
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to create clients in this tenant';
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.find_similar_clients(p_tenant_id, p_name, p_phone, p_email) AS s
    WHERE s.id <> ALL (coalesce(p_known, ARRAY[]::uuid[]))
  );
END;
$$;

REVOKE ALL ON FUNCTION public.similar_client_exists(uuid, text, text, text, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.similar_client_exists(uuid, text, text, text, uuid[]) TO authenticated;
