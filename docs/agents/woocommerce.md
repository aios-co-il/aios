# WooCommerce ingestion

`supabase/functions/sync-woocommerce-data/order-row.ts`, `customer-row.ts` and `product-row.ts` own resource validation (AIO-90). Invalid identifiers or malformed scalar fields fail the site before that resource's batch writes. Null addresses, amounts and collections retain the existing empty/default fallbacks.

The handler leaves the failed site's success checkpoint unchanged and reports its error. Writes completed for earlier resources remain; the sync does not roll back an entire site. `provider-rows.test.ts`, `order-row.test.ts` and the handler regression document these boundaries.
