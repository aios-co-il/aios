import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { AdAccountTable } from "../_shared/share-links/ad-account-url.ts";
import type {
  ShareAdAccountReads,
  ShareTableRow,
} from "./share-ad-account-links.ts";

const AD_INTEGRATION_TYPES = [
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
];

/**
 * Service-role reads for public-table, each filtered by the shared table's
 * tenant_id. Tables of shared agencies in other tenants are not linked: the
 * buttons are the table tenant's own ads tables, in the order crm-tables
 * lists that tenant's tables (category, then newest first). A failed read
 * logs and shows no button.
 */
export function supabaseShareAdAccountReads(
  supabase: SupabaseClient,
): ShareAdAccountReads {
  return {
    async tenantClientLinks(clientId, tenantId) {
      const { data, error } = await supabase
        .from("clients")
        .select("meta_ads_url, google_ads_url")
        .eq("id", clientId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error) {
        console.error("[public-table] client ad links read failed:", error);
        return null;
      }
      return data;
    },
    async tenantClientAdTables(clientId, tenantId) {
      const { data, error } = await supabase
        .from("crm_tables")
        .select("integration_type, integration_settings")
        .eq("tenant_id", tenantId)
        .or(
          `client_id.eq.${clientId},integration_settings->>clientId.eq.${clientId}`,
        )
        .in("integration_type", AD_INTEGRATION_TYPES)
        .order("category", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (error) {
        console.error("[public-table] client ad tables read failed:", error);
        return [];
      }
      return (data || []).map(toAdAccountTable);
    },
  };
}

/** The account ids a link is built from; every other setting is dropped. */
export function toAdAccountTable(table: ShareTableRow): AdAccountTable {
  const settings = table.integration_settings || {};
  return {
    integration_type: table.integration_type ?? null,
    integration_settings: {
      ad_account_id: textOrNull(settings.ad_account_id),
      customer_id: textOrNull(settings.customer_id),
    },
  };
}

/** An id setting as text (some rows store it as a number), or null. */
function textOrNull(value: unknown): string | null {
  if (typeof value === "number") {
    return String(value);
  }
  return typeof value === "string" ? value : null;
}
