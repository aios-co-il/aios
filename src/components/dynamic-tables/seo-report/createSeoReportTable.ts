import { supabase } from "@/integrations/supabase/client";
import type { SeoReportClient } from "./seoReportTypes";

/** The sources picked in the new-report form. */
export interface UnifiedSeoSources {
  ahrefsProjectId: string | null;
  gscIntegrationId: string | null;
  gscSiteUrl: string;
  gaIntegrationId: string | null;
  gaPropertyId: string;
}

/** Common crm-tables "create" fields for an SEO report table. */
function seoTableBase(
  tenantId: string | null | undefined,
  client: SeoReportClient | undefined,
  clientId: string,
  name: string,
  slug: string,
  description: string,
) {
  return {
    action: "create",
    tenantId,
    name,
    slug,
    description,
    category: "seo",
    icon: "TrendingUp",
    agencyId: client?.agency_id || null,
    clientId,
    integration_type: "ahrefs",
  };
}

/** Creates a table that shows the client's stored Ahrefs reports for a domain. */
export async function createAhrefsReportTable(args: {
  tenantId: string | null | undefined;
  client: SeoReportClient | undefined;
  clientId: string;
  name: string;
  slug: string;
  domain: string;
}): Promise<void> {
  const { tenantId, client, clientId, name, slug, domain } = args;
  const { error } = await supabase.functions.invoke("crm-tables", {
    body: {
      ...seoTableBase(
        tenantId,
        client,
        clientId,
        name,
        slug,
        `דוח SEO עבור ${domain}`,
      ),
      integration_settings: {
        data_source: "ahrefs_reports",
        targetDomain: domain,
        reportType: "site_explorer",
        clientId,
      },
    },
  });
  if (error) {
    throw error;
  }
}

/** Creates one table that joins Ahrefs, GSC and GA for the client. */
export async function createUnifiedSeoTable(args: {
  tenantId: string | null | undefined;
  client: SeoReportClient | undefined;
  clientId: string;
  name: string;
  slug: string;
  domain: string;
  sources: UnifiedSeoSources;
}): Promise<void> {
  const { tenantId, client, clientId, name, slug, domain, sources } = args;
  const gscSite = sources.gscIntegrationId ? sources.gscSiteUrl || null : null;
  const { error } = await supabase.functions.invoke("crm-tables", {
    body: {
      ...seoTableBase(
        tenantId,
        client,
        clientId,
        name,
        slug,
        `דוח SEO מאוחד עבור ${domain || client?.name || ""}`,
      ),
      integration_settings: {
        data_source: "seo_unified",
        clientId,
        targetDomain: domain,
        reportType: "site_explorer",
        ahrefs_project_id: sources.ahrefsProjectId,
        gsc_integration_id: sources.gscIntegrationId,
        linkedGscSiteUrl: gscSite,
        gsc_site_url: gscSite,
        ga_integration_id: sources.gaIntegrationId,
        ga_property_id: sources.gaIntegrationId
          ? sources.gaPropertyId || null
          : null,
      },
    },
  });
  if (error) {
    throw error;
  }
}
