import { integrationLabel } from "./clientIntegrationTypes";
import type { TenantResourceRows } from "./loadShareableResources";
import type { ShareableResource } from "./shareableTypes";

type ClientLinks = {
  clientId: string;
  clientTypes: Set<string>;
  clientAutomationIds: Set<string>;
  clientIntegrationIds: Set<string>;
};

/** One shareable entry per row, marked when it belongs to the client. */
export function buildShareableResources(
  rows: TenantResourceRows,
  links: ClientLinks,
): Array<ShareableResource> {
  return [
    ...integrationResources(rows, links),
    ...rows.pages.map((page) => ({
      id: page.id,
      kind: "social_page" as const,
      label: page.page_name || page.platform || "עמוד",
      subtitle: page.platform,
      clientRelated: page.client_id === links.clientId,
    })),
    ...rows.sites.map((site) => ({
      id: site.id,
      kind: "wordpress_site" as const,
      label: site.site_name || site.site_url,
      subtitle: site.site_url,
      clientRelated: site.client_id === links.clientId,
    })),
    ...rows.tables.map((table) => ({
      id: table.id,
      kind: "crm_table" as const,
      label: table.name,
      subtitle: table.integration_type || undefined,
      clientRelated: table.client_id === links.clientId,
    })),
    ...rows.automations.map((aut) => ({
      id: aut.id,
      kind: "automation" as const,
      label: aut.name,
      subtitle: aut.is_flow ? "זרימה" : "אוטומציה",
      clientRelated: links.clientAutomationIds.has(aut.id),
    })),
  ];
}

/**
 * Integrations except AI keys; one is the client's when the client uses its
 * type, one of the client's tables does, or a client automation names it.
 */
function integrationResources(
  rows: TenantResourceRows,
  links: ClientLinks,
): Array<ShareableResource> {
  const clientTableTypes = new Set(
    rows.tables
      .filter((t) => t.client_id === links.clientId && t.integration_type)
      .map((t) => t.integration_type as string),
  );
  return rows.integrations
    .filter((integ) => integ.integration_type !== "llm")
    .map((integ) => ({
      id: integ.id,
      kind: "integration",
      label: integrationLabel(integ.integration_type, integ.display_name),
      subtitle: integ.user_id ? "חיבור אישי" : "חיבור ארגוני",
      clientRelated:
        links.clientTypes.has(integ.integration_type) ||
        clientTableTypes.has(integ.integration_type) ||
        links.clientIntegrationIds.has(integ.id),
    }));
}
