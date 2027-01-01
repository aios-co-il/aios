-- Messages of a chat line follow the line's sharing setting (tenant_integrations.connection_visibility).
-- "Users view chat messages with connection access" stays as it is: it also covers organization
-- owners and rows that name no line. Personal permissions on a chat line are managed by its user
-- and the organization's owners.

-- Chat lines the signed-in user reads in their active organization: their own, org-wide ones, lines
-- with no user (the organization's), lines shared with them by name, gateway lines assigned to
-- them, and lines another organization shared with theirs. A list, so a policy reads it once per
-- query and not per row.
CREATE OR REPLACE FUNCTION public.my_chat_line_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(array_agg(ti.id), ARRAY[]::uuid[])
  FROM public.tenant_integrations ti
  CROSS JOIN (SELECT public.get_user_tenant_id(auth.uid()) AS tenant_id) active
  WHERE ti.is_active = true
    AND (
      (
        ti.tenant_id = active.tenant_id
        AND (
          ti.user_id IS NULL
          OR ti.user_id = auth.uid()
          OR ti.connection_visibility = 'org'
          OR EXISTS (
            SELECT 1
            FROM public.integration_user_permissions iup
            WHERE iup.integration_id = ti.id
              AND iup.user_id = auth.uid()
          )
          OR (
            EXISTS (
              SELECT 1
              FROM public.wa_line_assignments a
              WHERE a.integration_id = ti.id
                AND a.tenant_id = ti.tenant_id
            )
            AND public.wa_line_access_level(ti.id, auth.uid()) IS NOT NULL
          )
        )
      )
      OR (
        ti.tenant_id <> active.tenant_id
        AND EXISTS (
          SELECT 1
          FROM public.integration_tenant_access ita
          WHERE ita.integration_id = ti.id
            AND ita.accessing_tenant_id = active.tenant_id
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.my_chat_line_ids() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_chat_line_ids() TO authenticated, service_role;

-- Members read unblocked messages of the lines shared with them.
DROP POLICY IF EXISTS "Tenant members can view messages from explicitly shared integra" ON public.chat_messages;
DROP POLICY IF EXISTS "Members view messages of lines shared with them" ON public.chat_messages;
CREATE POLICY "Members view messages of lines shared with them"
  ON public.chat_messages
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.get_user_tenant_id(auth.uid())
    AND (is_blocked IS NULL OR is_blocked = false)
    AND integration_id = ANY ((SELECT public.my_chat_line_ids())::uuid[])
  );

-- A connection's own user and its organization's owners manage its personal permissions. On
-- connections that carry no chats, every member of the organization still does.
DROP POLICY IF EXISTS "Integration owners can manage permissions" ON public.integration_user_permissions;
CREATE POLICY "Integration owners can manage permissions"
  ON public.integration_user_permissions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      WHERE ti.id = integration_user_permissions.integration_id
        AND (
          ti.user_id = auth.uid()
          OR (
            ti.tenant_id = public.get_user_tenant_id(auth.uid())
            AND (
              public.has_role(auth.uid(), 'owner'::public.app_role)
              OR ti.integration_type <> ALL (
                ARRAY['green_api', 'manus_wa', 'meta_whatsapp', 'telegram', 'manychat']
              )
            )
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      WHERE ti.id = integration_user_permissions.integration_id
        AND (
          ti.user_id = auth.uid()
          OR (
            ti.tenant_id = public.get_user_tenant_id(auth.uid())
            AND (
              public.has_role(auth.uid(), 'owner'::public.app_role)
              OR ti.integration_type <> ALL (
                ARRAY['green_api', 'manus_wa', 'meta_whatsapp', 'telegram', 'manychat']
              )
            )
          )
        )
    )
  );
