-- Shopify stores: tenant_users owner without user_roles can write (matches edge manager check).
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text,
    true
  );
$fn$;

DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_tenant uuid;
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_store uuid;
  v_rows integer;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA shopify mgr', 'qa-shopify-mgr-' || v_tag) RETURNING id INTO v_tenant;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-shopify-' || v_tag || '-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_member]) AS u;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_tenant, v_owner, 'owner'),
    (v_tenant, v_member, 'member');
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_tenant),
    (v_member, v_tenant);

  INSERT INTO public.shopify_stores (
    tenant_id, shop_domain, is_active, sync_enabled
  ) VALUES (
    v_tenant, 'qa-' || v_tag || '.myshopify.com', true, true
  ) RETURNING id INTO v_store;

  -- Tenant owner via tenant_users only (no user_roles row) may update the store.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  UPDATE public.shopify_stores
  SET store_name = 'QA updated'
  WHERE id = v_store;
  RESET ROLE;

  -- Member cannot update.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  UPDATE public.shopify_stores
  SET store_name = 'blocked'
  WHERE id = v_store;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows > 0 THEN
    RAISE EXCEPTION 'member must not update shopify_stores';
  END IF;
  RESET ROLE;
END;
$test$;

SELECT 'Shopify stores manager RLS matches edge managers' AS result;

ROLLBACK;