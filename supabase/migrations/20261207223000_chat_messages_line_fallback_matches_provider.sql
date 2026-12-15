-- A chat row without integration_id falls back to the sender's WhatsApp line
-- by owner (connection_user_id). The fallback matched any Green API or Manus
-- line of that owner, so when one person owns a private Green line and an
-- org-wide Manus line (David: his personal phone and Carmen's line), every
-- member of the tenant could read the private line's rows through the org
-- line. The fallback now also requires the line's type to be the row's
-- provider; rows with integration_id, and every other branch, are unchanged.

DROP POLICY IF EXISTS "Users view chat messages with connection access" ON public.chat_messages;

-- Super admins, tenant owners, the line owner, and members the row's line is shared with (org-wide or by permission).
CREATE POLICY "Users view chat messages with connection access"
ON public.chat_messages
FOR SELECT
TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (
    tenant_id = public.get_user_tenant_id(auth.uid())
    AND public.has_role(auth.uid(), 'owner'::public.app_role)
  )
  OR (
    connection_user_id = auth.uid()
    AND tenant_id = public.get_user_tenant_id(auth.uid())
    AND (is_blocked IS NULL OR is_blocked = false)
  )
  OR (
    tenant_id = public.get_user_tenant_id(auth.uid())
    AND (is_blocked IS NULL OR is_blocked = false)
    AND EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      WHERE (
          ti.id = chat_messages.integration_id
          OR (
            chat_messages.integration_id IS NULL
            AND ti.user_id = chat_messages.connection_user_id
            AND ti.integration_type = ANY (ARRAY['green_api'::text, 'manus_wa'::text])
            AND ti.integration_type = chat_messages.provider::text
          )
        )
        AND ti.tenant_id = chat_messages.tenant_id
        AND ti.is_active = true
        AND ti.connection_visibility = 'org'::text
    )
  )
  OR (
    tenant_id = public.get_user_tenant_id(auth.uid())
    AND (is_blocked IS NULL OR is_blocked = false)
    AND EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      JOIN public.integration_user_permissions iup ON iup.integration_id = ti.id
      WHERE (
          ti.id = chat_messages.integration_id
          OR (
            chat_messages.integration_id IS NULL
            AND ti.user_id = chat_messages.connection_user_id
            AND ti.integration_type = ANY (ARRAY['green_api'::text, 'manus_wa'::text])
            AND ti.integration_type = chat_messages.provider::text
          )
        )
        AND ti.tenant_id = chat_messages.tenant_id
        AND ti.is_active = true
        AND iup.user_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "Users insert chat messages with connection access" ON public.chat_messages;

-- Members insert rows on their own line, or on a line shared with them (org-wide or by permission).
CREATE POLICY "Users insert chat messages with connection access"
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (
  tenant_id = public.get_user_tenant_id(auth.uid())
  AND (
    connection_user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      WHERE (
          ti.id = chat_messages.integration_id
          OR (
            chat_messages.integration_id IS NULL
            AND ti.user_id = chat_messages.connection_user_id
            AND ti.integration_type = ANY (ARRAY['green_api'::text, 'manus_wa'::text])
            AND ti.integration_type = chat_messages.provider::text
          )
        )
        AND ti.tenant_id = chat_messages.tenant_id
        AND ti.is_active = true
        AND ti.connection_visibility = 'org'::text
    )
    OR EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      JOIN public.integration_user_permissions iup ON iup.integration_id = ti.id
      WHERE (
          ti.id = chat_messages.integration_id
          OR (
            chat_messages.integration_id IS NULL
            AND ti.user_id = chat_messages.connection_user_id
            AND ti.integration_type = ANY (ARRAY['green_api'::text, 'manus_wa'::text])
            AND ti.integration_type = chat_messages.provider::text
          )
        )
        AND ti.tenant_id = chat_messages.tenant_id
        AND ti.is_active = true
        AND iup.user_id = auth.uid()
    )
  )
);
