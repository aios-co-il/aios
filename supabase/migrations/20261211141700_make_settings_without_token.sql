-- Make settings without the API token in the browser (step 2 of the Make
-- token fix; make-api already finds the account from tenant_id, PR 1947).
-- Both functions run as the caller (SECURITY INVOKER), so the existing
-- tenant_integrations RLS still decides which rows they read and change.

-- The tenant's make_api row without its token: id, is_active, the settings
-- minus api_token, and whether a token is saved. The oldest row when there
-- are two, like make-api. NULL when the caller sees no row.
CREATE OR REPLACE FUNCTION public.make_settings_status(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', ti.id,
    'is_active', ti.is_active,
    'settings', coalesce(ti.settings, '{}'::jsonb) - 'api_token',
    'has_token', coalesce(ti.settings ->> 'api_token', '') <> ''
  )
  FROM public.tenant_integrations ti
  WHERE ti.tenant_id = p_tenant_id
    AND ti.integration_type = 'make_api'
  ORDER BY ti.created_at
  LIMIT 1;
$$;

-- Saves the settings onto a make_api row and turns it on. An empty or
-- missing api_token keeps the saved one, so the screen never needs to read
-- it back.
CREATE OR REPLACE FUNCTION public.update_make_settings(
  p_integration_id uuid,
  p_settings jsonb
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  UPDATE public.tenant_integrations ti
  SET settings = CASE
        WHEN coalesce(p_settings ->> 'api_token', '') <> '' THEN p_settings
        ELSE (p_settings - 'api_token')
          || jsonb_strip_nulls(jsonb_build_object('api_token', ti.settings -> 'api_token'))
      END,
      is_active = true,
      updated_at = now()
  WHERE ti.id = p_integration_id
    AND ti.integration_type = 'make_api';
$$;

REVOKE ALL ON FUNCTION public.make_settings_status(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_make_settings(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.make_settings_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_make_settings(uuid, jsonb) TO authenticated;
