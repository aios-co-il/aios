import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import {
  pickLinkedSeoTables,
  type SeoCrmTableRow,
  type SeoCrmTable,
} from "./seo-scope/linkedTables";
import {
  normalizeSeoDomain,
  selectSeoTableForClient,
  seoTableDomain,
} from "@/lib/seoDomain";

export function useSeoScope(clientId: string | undefined) {
  return useQuery<SeoScope>({
    queryKey: ["seo-scope", clientId],
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!clientId) {
        return {
          clientId: "",
          clientTenantId: null,
          agencyId: null,
          clientWebsite: null,
          clientGscSiteUrl: null,
          expectedDomain: "",
          accessibleTenantIds: [],
          seoTable: null,
          gaTables: [],
          gscTables: [],
        };
      }

      // 1. Load the client itself
      const { data: client } = await supabase
        .from("clients")
        .select("id, tenant_id, agency_id, website, gsc_site_url")
        .eq("id", clientId)
        .maybeSingle();

      const clientTenantId = client?.tenant_id ?? null;
      const agencyId = client?.agency_id ?? null;
      const clientWebsite =
        (client as { website?: string | null } | null)?.website ?? null;
      const clientGscSiteUrl =
        (client as { gsc_site_url?: string | null } | null)?.gsc_site_url ??
        null;

      // 2. Build the set of accessible tenant_ids via agency_tenant_access
      const tenantSet = new Set<string>();
      if (clientTenantId) {
        tenantSet.add(clientTenantId);
      }

      if (agencyId) {
        const { data: accessRows } = await supabase
          .from("agency_tenant_access")
          .select("accessing_tenant_id, source_tenant_id")
          .eq("agency_id", agencyId);

        for (const row of accessRows || []) {
          if (row.accessing_tenant_id) {
            tenantSet.add(row.accessing_tenant_id);
          }
          if (row.source_tenant_id) {
            tenantSet.add(row.source_tenant_id);
          }
        }
      }

      const accessibleTenantIds = Array.from(tenantSet);

      // 3. Find the SEO/Ahrefs table for this client across ALL accessible tenants.
      //    Filter by client_id is the strongest signal; fall back to legacy
      //    integration_settings.clientId match for older tables that lack the FK.
      //    When several tables claim the client, the one tracking the client's
      //    own domain wins — a stray table for another site must never become
      //    the source of truth for this client's SEO report.
      let seoTable: SeoScope["seoTable"] = null;
      let gaTables: Array<SeoCrmTable> = [];
      let gscTables: Array<SeoCrmTable> = [];

      if (accessibleTenantIds.length > 0) {
        // The client's own tables count in any organization; RLS decides which
        // the user may read.
        const inScope = `tenant_id.in.(${accessibleTenantIds.join(",")}),client_id.eq.${clientId}`;
        const { data: seoCandidates } = await supabase
          .from("crm_tables")
          .select(
            "id, tenant_id, name, slug, integration_type, integration_settings, client_id, agency_id, created_at, updated_at",
          )
          .or(inScope)
          .eq("integration_type", "ahrefs")
          .limit(200);

        seoTable = selectSeoTableForClient(
          seoCandidates || [],
          clientId,
          clientWebsite,
        );

        const { data: relatedTables } = await supabase
          .from("crm_tables")
          .select(
            "id, tenant_id, name, slug, integration_type, integration_settings, client_id, agency_id",
          )
          .or(inScope)
          .in("integration_type", [
            "google_search_console",
            "google_analytics",
          ]);

        ({ gaTables, gscTables } = pickLinkedSeoTables(
          relatedTables || [],
          seoTable,
          clientId,
        ));
      }

      return {
        clientId,
        clientTenantId,
        agencyId,
        clientWebsite,
        clientGscSiteUrl,
        expectedDomain:
          normalizeSeoDomain(clientWebsite) ||
          (seoTable ? seoTableDomain(seoTable) : ""),
        accessibleTenantIds,
        seoTable,
        gaTables,
        gscTables,
      };
    },
  });
}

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
