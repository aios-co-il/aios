import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { ShareTarget } from "./share-integrations.ts";

export type AssetSelection = {
  client_id: string;
  selectedPageIds: Array<string>;
  selectedSiteIds: Array<string>;
  selectedTableIds: Array<string>;
  selectedDashboardIds: Array<string>;
};

/**
 * Shares the selected social pages, WordPress sites and CRM tables of the
 * client (and source tenant) with the new tenant.
 */
export async function shareClientAssets(
  admin: SupabaseClient,
  target: ShareTarget,
  selection: AssetSelection,
) {
  const { sourceTenantId, targetTenantId, userId, warnings } = target;
  const {
    client_id,
    selectedPageIds,
    selectedSiteIds,
    selectedTableIds,
    selectedDashboardIds,
  } = selection;
  let sharedPagesCount = 0;
  if (selectedPageIds.length) {
    const { data: socialPages, error: pagesLoadErr } = await admin
      .from("social_pages")
      .select("id")
      .eq("client_id", client_id)
      .in("id", selectedPageIds);

    if (pagesLoadErr) {
      warnings.push("social_pages load: " + pagesLoadErr.message);
    }

    const pageRows = (socialPages || []).map((p: any) => ({
      social_page_id: p.id,
      tenant_id: targetTenantId,
      shared_by: userId,
    }));

    if (pageRows.length) {
      const { error: pagesErr } = await admin
        .from("social_pages_shared_tenants")
        .upsert(pageRows, {
          onConflict: "social_page_id,tenant_id",
          ignoreDuplicates: true,
        });
      if (pagesErr) {
        warnings.push("social_pages_shared: " + pagesErr.message);
      } else {
        sharedPagesCount = pageRows.length;
      }
    }
  }

  // ── Share selected wordpress sites (client-scoped only) ───────────────────
  let sharedSitesCount = 0;
  if (selectedSiteIds.length) {
    const { data: wpSites, error: sitesLoadErr } = await admin
      .from("social_media_wordpress_sites")
      .select("id")
      .eq("tenant_id", sourceTenantId)
      .eq("client_id", client_id)
      .in("id", selectedSiteIds);

    if (sitesLoadErr) {
      warnings.push("wordpress_sites load: " + sitesLoadErr.message);
    }

    const siteRows = (wpSites || []).map((s: any) => ({
      site_id: s.id,
      tenant_id: targetTenantId,
      shared_by: userId,
    }));

    if (siteRows.length) {
      const { error: sitesErr } = await admin
        .from("wordpress_sites_shared_tenants")
        .upsert(siteRows, {
          onConflict: "site_id,tenant_id",
          ignoreDuplicates: true,
        });
      if (sitesErr) {
        warnings.push("wordpress_sites_shared: " + sitesErr.message);
      } else {
        sharedSitesCount = siteRows.length;
      }
    }
  }

  // ── Share selected CRM tables ─────────────────────────────────────────────
  let sharedTablesCount = 0;
  if (selectedTableIds.length) {
    const { data: tables, error: tablesLoadErr } = await admin
      .from("crm_tables")
      .select("id")
      .eq("tenant_id", sourceTenantId)
      .eq("client_id", client_id)
      .in("id", selectedTableIds);

    if (tablesLoadErr) {
      warnings.push("crm_tables load: " + tablesLoadErr.message);
    }

    const tableRows = (tables || []).map((t: any) => ({
      crm_table_id: t.id,
      tenant_id: targetTenantId,
      shared_by: userId,
    }));

    if (tableRows.length) {
      const { error: tablesErr } = await admin
        .from("crm_tables_shared_tenants")
        .upsert(tableRows, {
          onConflict: "crm_table_id,tenant_id",
          ignoreDuplicates: true,
        });
      if (tablesErr) {
        warnings.push("crm_tables_shared: " + tablesErr.message);
      } else {
        sharedTablesCount = tableRows.length;
      }
    }
  }

  let sharedDashboardsCount = 0;
  if (selectedDashboardIds.length) {
    const { data: dashboards, error: dashLoadErr } = await admin
      .from("crm_dashboards")
      .select("id")
      .eq("tenant_id", sourceTenantId)
      .eq("client_id", client_id)
      .in("id", selectedDashboardIds);

    if (dashLoadErr) {
      warnings.push("crm_dashboards load: " + dashLoadErr.message);
    }

    const dashRows = (dashboards || []).map((d: { id: string }) => ({
      dashboard_id: d.id,
      tenant_id: targetTenantId,
      shared_by: userId,
    }));

    if (dashRows.length) {
      const { error: dashErr } = await admin
        .from("crm_dashboards_shared_tenants")
        .upsert(dashRows, {
          onConflict: "dashboard_id,tenant_id",
          ignoreDuplicates: true,
        });
      if (dashErr) {
        warnings.push("crm_dashboards_shared: " + dashErr.message);
      } else {
        sharedDashboardsCount = dashRows.length;
      }
    }
  }

  return {
    sharedPagesCount,
    sharedSitesCount,
    sharedTablesCount,
    sharedDashboardsCount,
  };
}
