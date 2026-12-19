import type { Tables } from "../../_shared/database.types.ts";
import { getPath } from "../../_shared/provider-json.ts";
/**
 * The client's SEO table for a domain: the crm_tables row (integration
 * ahrefs) a report's keywords are copied into.
 */
import type { Db } from "../db.ts";

/** The client's Ahrefs tables. */
export async function clientSeoTables(
  supabase: Db,
  clientId: string,
): Promise<Array<
  Pick<Tables<"crm_tables">, "id" | "integration_settings">
> | null> {
  const { data } = await supabase
    .from("crm_tables")
    .select("id, integration_settings")
    .eq("client_id", clientId)
    .eq("integration_type", "ahrefs");
  return data;
}

/** Whether a table is the one for this domain. */
export function isDomainTable(
  t: Pick<Tables<"crm_tables">, "id" | "integration_settings">,
  domain: string,
): boolean {
  return getPath(t.integration_settings, "targetDomain") === domain;
}

/** Creates the domain's SEO table when the client has none; errors are logged. */
export async function ensureSeoTable(
  supabase: Db,
  tenantId: string,
  clientId: string,
  domain: string,
): Promise<void> {
  try {
    const existingTables = await clientSeoTables(supabase, clientId);
    const domainTableExists = existingTables?.some(
      (t: Pick<Tables<"crm_tables">, "id" | "integration_settings">) =>
        isDomainTable(t, domain),
    );
    if (!domainTableExists) {
      await supabase.from("crm_tables").insert({
        tenant_id: tenantId,
        client_id: clientId,
        name: domain,
        slug: `seo-${domain.replace(/\./g, "-")}-${Date.now()}`,
        integration_type: "ahrefs",
        category: "seo",
        description: `דוח SEO אוטומטי עבור ${domain}`,
        integration_settings: {
          data_source: "ahrefs_reports",
          targetDomain: domain,
          clientId,
        },
      });
    }
  } catch (e) {
    console.error("Error auto-creating SEO table:", e);
  }
}
