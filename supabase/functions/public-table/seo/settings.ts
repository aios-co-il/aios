import type { ShareTable } from "../share.ts";

/** What an Ahrefs table's settings say about the report's client and sources. */
export type SeoSettings = {
  targetClientId: string | null;
  targetDomain: string | null;
  linkedGscSiteUrl: string | null;
  linkedGaTableId: string | null;
  linkedGscTableId: string | null;
};

/** Reads the SEO report settings; the table's own client stands in for a missing one. */
export function readSeoSettings(table: ShareTable): SeoSettings {
  const settings = table.integration_settings || {};
  return {
    targetClientId: textOrNull(settings.clientId || table.client_id),
    targetDomain: textOrNull(settings.targetDomain),
    linkedGscSiteUrl: textOrNull(
      settings.linkedGscSiteUrl || settings.gsc_site_url,
    ),
    linkedGaTableId: textOrNull(settings.linkedGaTableId),
    linkedGscTableId: textOrNull(settings.linkedGscTableId),
  };
}

/** A truthy settings value as stored (always text in practice), else null. */
function textOrNull(value: unknown): string | null {
  return value ? (value as string) : null;
}
