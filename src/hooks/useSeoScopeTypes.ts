import type { Tables } from "@/integrations/supabase/types";
import type { withSeoTableSettings } from "@/types/marketingPipeline";

export type SeoCrmTableRow = Pick<
  Tables<"crm_tables">,
  | "id"
  | "tenant_id"
  | "name"
  | "slug"
  | "integration_type"
  | "integration_settings"
  | "client_id"
  | "agency_id"
>;

export type SeoCrmTable = ReturnType<
  typeof withSeoTableSettings<SeoCrmTableRow>
>;

export interface SeoScope {
  clientId: string;
  /** The client's "home" tenant (clients.tenant_id) */
  clientTenantId: string | null;
  /** The client's agency_id */
  agencyId: string | null;
  /** The client's own website, as stored on the client record. */
  clientWebsite: string | null;
  /** Search Console property URL on the client card (SEO clients). */
  clientGscSiteUrl: string | null;
  /**
   * The domain every SEO artifact for this client must belong to (normalized,
   * no protocol / www). Prefers the client's website, falls back to the domain
   * on the resolved SEO table. Empty when we have no signal.
   */
  expectedDomain: string;
  /**
   * All tenant_ids that may legitimately host SEO artifacts for this client.
   * Includes the client's home tenant + every tenant that shares the agency
   * via agency_tenant_access (both directions).
   */
  accessibleTenantIds: Array<string>;
  /** The SEO/Ahrefs crm_table for this client, looked up across all accessible tenants. */
  seoTable:
    (SeoCrmTableRow & { created_at: string; updated_at: string }) | null;
  /** GA crm_tables for this client, across all accessible tenants. */
  gaTables: Array<SeoCrmTable>;
  /** GSC crm_tables for this client, across all accessible tenants. */
  gscTables: Array<SeoCrmTable>;
}
