import { supabase } from "@/integrations/supabase/client";
import { buildShareableResources } from "./buildShareableResources";
import { findClientAutomationLinks } from "./clientAutomations";
import { integrationTypesForClient } from "./clientIntegrationTypes";
import type { ShareableResource } from "./shareableTypes";

/** Everything the tenant could share with a client's new organization. */
export async function loadShareableResourcesForClient(
  clientId: string,
  tenantId: string,
): Promise<Array<ShareableResource>> {
  const client = await fetchClient(clientId);
  const rows = await fetchTenantResources(tenantId);
  const links = findClientAutomationLinks(
    rows.automations,
    rows.flowSteps,
    clientId,
  );
  return buildShareableResources(rows, {
    clientId,
    clientTypes: integrationTypesForClient(client as Record<string, unknown>),
    clientAutomationIds: links.automationIds,
    clientIntegrationIds: links.integrationIds,
  });
}

export type TenantResourceRows = Awaited<
  ReturnType<typeof fetchTenantResources>
>;

/** Read the client's channel fields. */
async function fetchClient(clientId: string) {
  const { data: client, error: clientErr } = await supabase
    .from("clients")
    .select(
      "id, name, meta_ads_account_id, google_ads_account_id, ga_property_id, gsc_site_url, ahrefs_domain, website, services",
    )
    .eq("id", clientId)
    .maybeSingle();

  if (clientErr || !client) {
    throw clientErr || new Error("Client not found");
  }
  return client;
}

/** Read the tenant's integrations, pages, sites, tables and automations at once. */
async function fetchTenantResources(tenantId: string) {
  const [
    integrationsRes,
    pagesRes,
    sitesRes,
    tablesRes,
    automationsRes,
    flowStepsRes,
  ] = await Promise.all([
    supabase
      .from("tenant_integrations")
      .select(
        "id, integration_type, display_name, is_active, user_id, connection_visibility",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .is("shared_from_integration_id", null),
    supabase
      .from("social_pages")
      .select("id, page_name, platform, client_id")
      .eq("tenant_id", tenantId),
    supabase
      .from("social_media_wordpress_sites")
      .select("id, site_name, site_url, client_id")
      .eq("tenant_id", tenantId),
    supabase
      .from("crm_tables")
      .select("id, name, integration_type, client_id")
      .eq("tenant_id", tenantId),
    supabase
      .from("automations")
      .select("id, name, configuration, is_flow, active")
      .eq("tenant_id", tenantId)
      .eq("active", true),
    supabase
      .from("automation_flow_steps")
      .select("automation_id, configuration")
      .eq("tenant_id", tenantId),
  ]);
  return {
    integrations: integrationsRes.data || [],
    pages: pagesRes.data || [],
    sites: sitesRes.data || [],
    tables: tablesRes.data || [],
    automations: automationsRes.data || [],
    flowSteps: flowStepsRes.data || [],
  };
}
