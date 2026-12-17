import type { SeoCrmTable, SeoScope } from "./useSeoScopeTypes";
export type { SeoScope } from "./useSeoScopeTypes";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import { withSeoTableSettings } from "@/types/marketingPipeline";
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
        const { data: seoCandidates } = await supabase
          .from("crm_tables")
          .select(
            "id, tenant_id, name, slug, integration_type, integration_settings, client_id, agency_id, created_at, updated_at",
          )
          .in("tenant_id", accessibleTenantIds)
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
          .in("tenant_id", accessibleTenantIds)
          .in("integration_type", [
            "google_search_console",
            "google_analytics",
          ]);

        const all = relatedTables || [];
        function settingsClientId(table: { integration_settings?: unknown }) {
          const settings = (table.integration_settings || {}) as Record<
            string,
            unknown
          >;
          const id = settings.clientId ?? settings.client_id;
          return typeof id === "string" ? id : null;
        }
        const seoSettings = (seoTable?.integration_settings || {}) as Record<
          string,
          unknown
        >;
        const savedGaId =
          typeof seoSettings.linkedGaTableId === "string"
            ? seoSettings.linkedGaTableId
            : null;
        const savedGscId =
          typeof seoSettings.linkedGscTableId === "string"
            ? seoSettings.linkedGscTableId
            : null;
        // Keep this client's tables (any accessible tenant) plus the explicitly
        // saved link. Do not offer every Analytics property in the tenant —
        // a link to another client's table 403s for campaigners.
        function forThisClient(
          table: {
            id: string;
            client_id?: string | null;
            integration_settings?: unknown;
          },
          savedId: string | null,
        ) {
          return (
            table.client_id === clientId ||
            settingsClientId(table) === clientId ||
            (!!savedId && table.id === savedId)
          );
        }
        gaTables = all
          .filter(
            (t) =>
              t.integration_type === "google_analytics" &&
              forThisClient(t, savedGaId),
          )
          .map(withSeoTableSettings);
        gscTables = all
          .filter(
            (t) =>
              t.integration_type === "google_search_console" &&
              forThisClient(t, savedGscId),
          )
          .map(withSeoTableSettings);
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
