import { supabase } from "@/integrations/supabase/client";
import {
  wooSyncFailure,
  type WooSyncResult,
} from "@functions/_shared/woocommerce/sync-result";

/** Resolve only after this site's sync completed, so UI success means completion. */
export async function syncWooSite(siteId: string) {
  const { data, error } = await supabase.functions.invoke<WooSyncResult>(
    "sync-woocommerce-data",
    { body: { site_id: siteId } },
  );

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("WooCommerce sync returned no result");
  }

  const failure = wooSyncFailure(data, siteId);

  if (failure) {
    throw new Error(failure);
  }

  return data.summaries?.find((site) => site.site_id === siteId);
}
