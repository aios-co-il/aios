import { z } from "npm:zod@3.25.76";

const accountSettings = z.record(z.unknown());
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  META_SETTING_KEYS,
  META_TABLE_TYPES,
} from "../_shared/ad-tools/meta-links.ts";

/** Find the client account using its direct binding or newest configured report. */
export async function getClientAdAccount(
  supabase: DbClient,
  tenant_id: string,
  client_id: string,
): Promise<string | null> {
  // Column is meta_ads_account_id (not facebook_ad_account_id). Also fall back to crm_tables.
  const { data: cl } = await supabase
    .from("clients")
    .select("meta_ads_account_id")
    .eq("id", client_id)
    .maybeSingle();
  if (cl?.meta_ads_account_id) {
    return String(cl.meta_ads_account_id).replace(/^act_/, "");
  }

  const { data: tables } = await supabase
    .from("crm_tables")
    .select("integration_settings, last_sync_at")
    .eq("client_id", client_id)
    .in("integration_type", META_TABLE_TYPES)
    .order("last_sync_at", { ascending: false, nullsFirst: false });
  for (const t of tables || []) {
    const parsed = accountSettings.safeParse(t?.integration_settings);
    const s = parsed.success ? parsed.data : {};
    const acc = META_SETTING_KEYS.map((k) => s[k]).find(Boolean);
    if (acc) {
      return String(acc).replace(/^act_/, "");
    }
  }
  return null;
}
