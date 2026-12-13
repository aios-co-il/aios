import { supabase } from "@/integrations/supabase/client";

/**
 * The dashboard's home tenant and its client's website (for the default slug).
 * Shares are stored under the dashboard's tenant, not the UI tenant, so MC can
 * manage DMM-hosted DMM-MC dashboards without a second orphan share row.
 */
export async function fetchShareMeta(
  dashboardId: string,
  fallbackTenantId: string,
) {
  const { data: dash } = await supabase
    .from("crm_dashboards")
    .select("client_id, tenant_id")
    .eq("id", dashboardId)
    .maybeSingle();
  let website: string | null = null;
  if (dash?.client_id) {
    const { data: client } = await supabase
      .from("clients")
      .select("website")
      .eq("id", dash.client_id)
      .maybeSingle();
    website = client?.website ?? null;
  }
  return { tenantId: dash?.tenant_id || fallbackTenantId, website };
}

/** A dashboard's share links, newest first. */
export async function fetchShares(dashboardId: string) {
  const { data, error } = await supabase
    .from("dashboard_shares")
    .select("*")
    .eq("dashboard_id", dashboardId)
    .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  return data || [];
}

/** Writes share columns with a fresh updated_at. */
export async function updateShare(
  shareId: string,
  changes: { is_active?: boolean; share_token?: string },
) {
  const { error } = await supabase
    .from("dashboard_shares")
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq("id", shareId);
  if (error) {
    throw error;
  }
}
