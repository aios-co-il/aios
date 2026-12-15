import { resolveSeoLinkedGscSiteUrl } from "@/lib/seoDomain";

/** A crm_table row the SEO report links to (SEO, GA or GSC table). */
export interface LinkedTable {
  id: string;
  name?: string;
  tenant_id?: string | null;
  client_id?: string | null;
  integration_settings?: unknown;
}

/** Language filter saved for the Search Console views. */
export type GscLangFilter = "all" | "he" | "en";

/** What the SEO table's integration_settings say about its links. */
export interface SeoTableLinks {
  ahrefsProjectId: string | number | null;
  ahrefsMode: string | null;
  ahrefsProtocol: string | null;
  targetDomain: string;
  savedGaTableId: string;
  savedGscTableId: string;
  savedGscIntegrationId: string;
  savedGscSiteUrl: string;
  savedGscLangFilter: GscLangFilter;
}

/** Scope fields the links depend on. */
interface LinkScope {
  clientGscSiteUrl?: string | null;
  expectedDomain: string;
}

/**
 * Reads the Ahrefs settings and saved GA/GSC links of the client's SEO table.
 * Missing values fall back the way the report always did ("" or null).
 */
export function readSeoTableLinks(
  seoTable: LinkedTable | null,
  scope: LinkScope,
): SeoTableLinks {
  const settings = (seoTable?.integration_settings || {}) as Record<
    string,
    unknown
  >;
  return {
    ahrefsProjectId:
      (settings.ahrefs_project_id as string | number | undefined) ?? null,
    ahrefsMode: (settings.ahrefs_mode as string | undefined) ?? null,
    ahrefsProtocol: (settings.ahrefs_protocol as string | undefined) ?? null,
    targetDomain: (settings.targetDomain as string) || "",
    savedGaTableId: (settings.linkedGaTableId as string) || "",
    savedGscTableId: (settings.linkedGscTableId as string) || "",
    savedGscIntegrationId: (settings.gsc_integration_id as string) || "",
    savedGscSiteUrl: resolveSeoLinkedGscSiteUrl({
      integrationSettings: settings,
      clientGscSiteUrl: scope.clientGscSiteUrl,
      expectedDomain: scope.expectedDomain,
    }),
    savedGscLangFilter: ((settings.linkedGscLangFilter as string) ||
      "all") as GscLangFilter,
  };
}
