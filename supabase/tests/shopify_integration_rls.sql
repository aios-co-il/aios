-- Shopify integration RLS: member reads own tenant orders; foreign tenant cannot.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

CREATE FUNCTION pg_temp.qa_switch(p_user uuid, p_tenant uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  INSERT INTO public.user_active_tenant (user_id, tenant_id, updated_at)
  VALUES (p_user, p_tenant, now())
  ON CONFLICT (user_id) DO UPDATE
    SET tenant_id = EXCLUDED.tenant_id, updated_at = EXCLUDED.updated_at;
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_own uuid;
  v_foreign uuid;
  v_store uuid := gen_random_uuid();
  v_order uuid := gen_random_uuid();
  v_count int;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES
    (v_member, 'qa-shopify-' || v_member || '@example.invalid'),
    (v_other, 'qa-shopify-other-' || v_other || '@example.invalid');

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA Shopify own', 'qa-shopify-own-' || v_tag)
  RETURNING id INTO v_own;

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA Shopify foreign', 'qa-shopify-foreign-' || v_tag)
  RETURNING id INTO v_foreign;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_member, 'owner'),
    (v_foreign, v_other, 'owner');

  INSERT INTO public.shopify_stores (id, tenant_id, shop_domain, admin_access_token)
  VALUES (v_store, v_own, 'qa-' || v_tag || '.myshopify.com', 'shpat_qa_token');

  INSERT INTO public.shopify_orders (
    id, tenant_id, store_id, shopify_order_id, order_number, status, total, date_created
  ) VALUES (v_order, v_own, v_store, 1001, '#1001', 'paid', 42, now());

  PERFORM pg_temp.qa_sign_in(v_member);
  PERFORM pg_temp.qa_switch(v_member, v_own);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.shopify_orders WHERE id = v_order;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'member should read own tenant shopify order, got %', v_count;
  END IF;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_other);
  PERFORM pg_temp.qa_switch(v_other, v_foreign);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.shopify_orders WHERE id = v_order;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'foreign tenant must not read shopify order, got %', v_count;
  END IF;
  RESET ROLE;
END
$test$;

SELECT 'shopify_integration_rls: tenant member read + cross-tenant deny passed' AS result;

ROLLBACK;