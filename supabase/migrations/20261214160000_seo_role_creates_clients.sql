-- SEO workers may open a new client, like campaigners.
--
-- Why: David (14.12): an SEO worker must be able to open clients the way a
-- campaigner does. create_client_with_assignment allowed owner, team_manager,
-- sales_person and campaigner, so an SEO-only member got "Not authorized to
-- create clients in this tenant" (Production, 14.12 09:48Z, DMM).
--
-- What changes (a permission change for the SEO role):
-- 1. The role check also accepts 'seo' in the active organization (has_role
--    checks the active tenant).
-- 2. Grants follow the migration rules: no PUBLIC or anon execute.
-- Everything else is as in the baseline: same tenant, an agency of that
-- tenant or shared with it, and the creator's campaigner card joins
-- client_team when there is one.
--
-- The creator picks the client's services and SEO flag like any user (David,
-- 14.12); nothing is tagged for them. An SEO-only member reads only
-- SEO-tagged clients, so a client they open without SEO stays out of their
-- own list afterwards.
--
-- Unchanged: who sees which clients (RLS on clients), and no other write
-- right for the SEO role. No rows change and nothing is sent.

-- Creates a client in the caller's active organization when their role there
-- may open clients, and assigns the caller's campaigner card to it.
CREATE OR REPLACE FUNCTION "public"."create_client_with_assignment"("p_tenant_id" "uuid", "p_agency_id" "uuid", "p_name" "text", "p_contact_name" "text" DEFAULT NULL::"text", "p_phone" "text" DEFAULT NULL::"text", "p_email" "text" DEFAULT NULL::"text", "p_folder_link" "text" DEFAULT NULL::"text", "p_retainer" numeric DEFAULT NULL::numeric, "p_monthly_budget" numeric DEFAULT NULL::numeric, "p_website" "text" DEFAULT NULL::"text", "p_notes" "text" DEFAULT NULL::"text", "p_is_seo_client" boolean DEFAULT false, "p_services" "text"[] DEFAULT ARRAY[]::"text"[], "p_meta_ads_account_id" "text" DEFAULT NULL::"text", "p_google_ads_account_id" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_client_id uuid;
  v_campaigner_id uuid;
  v_allowed boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_allowed :=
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
    );

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Not authorized to create clients in this tenant';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM agencies a
    WHERE a.id = p_agency_id
      AND (
        a.tenant_id = p_tenant_id
        OR EXISTS (
          SELECT 1 FROM agency_tenant_access ata
          WHERE ata.agency_id = a.id
            AND ata.accessing_tenant_id = p_tenant_id
        )
      )
  ) THEN
    RAISE EXCEPTION 'Agency does not belong to this tenant';
  END IF;

  INSERT INTO public.clients (
    name, contact_name, agency_id, tenant_id, phone, email, folder_link,
    retainer, monthly_budget, website, notes, is_seo_client, services,
    meta_ads_account_id, google_ads_account_id
  ) VALUES (
    p_name, p_contact_name, p_agency_id, p_tenant_id, p_phone, p_email, p_folder_link,
    p_retainer, p_monthly_budget, p_website, p_notes, p_is_seo_client, to_jsonb(p_services),
    p_meta_ads_account_id, p_google_ads_account_id
  ) RETURNING id INTO v_client_id;

  v_campaigner_id := public.get_user_campaigner_id(v_user_id);
  IF v_campaigner_id IS NOT NULL THEN
    INSERT INTO public.client_team (client_id, campaigner_id)
    VALUES (v_client_id, v_campaigner_id)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN v_client_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_client_with_assignment(uuid, uuid, text, text, text, text, text, numeric, numeric, text, text, boolean, text[], text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_client_with_assignment(uuid, uuid, text, text, text, text, text, numeric, numeric, text, text, boolean, text[], text, text) TO authenticated, service_role;

COMMENT ON FUNCTION public.create_client_with_assignment(uuid, uuid, text, text, text, text, text, numeric, numeric, text, text, boolean, text[], text, text) IS
  'Creates a client in the caller''s active tenant. Allowed roles there: owner, team_manager, sales_person, campaigner, seo. The caller picks the services (SEO or any other); nothing is tagged automatically.';
