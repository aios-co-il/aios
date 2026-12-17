-- Shopify: synced tables use tenant RLS; secrets are service-role only.
BEGIN;

DO $shopify_rls$
BEGIN
  IF has_table_privilege('authenticated', 'public.shopify_store_secrets', 'SELECT') THEN
    RAISE EXCEPTION 'shopify_store_secrets must not be readable by authenticated';
  END IF;
  IF has_table_privilege('anon', 'public.shopify_store_secrets', 'SELECT') THEN
    RAISE EXCEPTION 'shopify_store_secrets must not be readable by anon';
  END IF;
END;
$shopify_rls$;

SELECT 'Shopify RLS: secrets table locked to service role' AS result;

ROLLBACK;