-- The team of a client (client_team) follows access to the client itself: a member sees and edits
-- the team of the clients they work with. Opening a client still assigns its creator through
-- create_client_with_assignment.

-- Members see the team rows of the clients they see, and their own rows. The clients are read once
-- per query, under the row security of public.clients, which also covers what the per-row
-- "accessible clients" policy allowed.
DROP POLICY IF EXISTS "Users can view client_team in their tenant" ON public.client_team;
DROP POLICY IF EXISTS "Users can view client_team for accessible clients" ON public.client_team;
DROP POLICY IF EXISTS "Members view the team of clients they see" ON public.client_team;
CREATE POLICY "Members view the team of clients they see"
  ON public.client_team
  FOR SELECT
  TO authenticated
  USING (
    client_id IN (SELECT c.id FROM public.clients c)
    OR campaigner_id = (SELECT public.get_user_campaigner_id(auth.uid()))
    OR (SELECT public.is_super_admin(auth.uid()))
  );

-- Members assign people to clients of their active organization that they have access to.
DROP POLICY IF EXISTS "Users can insert client_team in their tenant" ON public.client_team;
CREATE POLICY "Users can insert client_team in their tenant"
  ON public.client_team
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.get_client_tenant_id(client_id) = public.get_user_tenant_id(auth.uid())
      AND public.user_can_access_client(auth.uid(), client_id)
    )
  );

-- Members change team rows of those clients, and a row stays on such a client.
DROP POLICY IF EXISTS "Users can update client_team in their tenant" ON public.client_team;
CREATE POLICY "Users can update client_team in their tenant"
  ON public.client_team
  FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.get_client_tenant_id(client_id) = public.get_user_tenant_id(auth.uid())
      AND public.user_can_access_client(auth.uid(), client_id)
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.get_client_tenant_id(client_id) = public.get_user_tenant_id(auth.uid())
      AND public.user_can_access_client(auth.uid(), client_id)
    )
  );

-- Members remove people from those clients.
DROP POLICY IF EXISTS "Users can delete client_team in their tenant" ON public.client_team;
CREATE POLICY "Users can delete client_team in their tenant"
  ON public.client_team
  FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.get_client_tenant_id(client_id) = public.get_user_tenant_id(auth.uid())
      AND public.user_can_access_client(auth.uid(), client_id)
    )
  );
