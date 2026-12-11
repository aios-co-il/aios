import { toPublicCachedShareBody } from "../cached-share-body.ts";
import { type ShareDb, seoShareResponse } from "../http.ts";
import type { ShareTable, StoredRow } from "../share.ts";
import { fetchGaRecordsForSeoChart } from "./ga-records.ts";
import { type GscBundle, loadGscBundle } from "./gsc-bundle.ts";
import { resolveGscSiteForClient } from "./gsc-site.ts";
import { buildSeoPayload } from "./seo-payload.ts";
import { type SeoSources, loadSeoSources } from "./seo-sources.ts";
import { type SeoSettings, readSeoSettings } from "./settings.ts";
import { readSeoShareCache, writeSeoShareCache } from "./share-cache.ts";

/** What the SEO share response needs from the request. */
export type SeoShareRequest = {
  shareToken: string;
  seoPart: string | null;
  liveGsc: boolean;
  agencyName: string | null;
  fields: Array<StoredRow> | null;
};

const NO_GSC: GscBundle = {
  gscRecords: [],
  gscMultiPeriod: null,
  gscSyncedAt: null,
};

/**
 * The visual SEO dashboard's payload for an Ahrefs table share, served from
 * the ten-minute cache when it holds a readable body. `seo_part=gsc` returns
 * only the GSC keywords; `core` everything but them.
 */
export async function serveSeoShare(
  supabase: ShareDb,
  table: ShareTable,
  request: SeoShareRequest,
): Promise<Response> {
  const { seoPart } = request;
  const cacheKey = seoCacheKey(request.shareToken, seoPart);
  const cachedResponse = await readCachedSeoShare(supabase, table, cacheKey);
  if (cachedResponse) {
    return cachedResponse;
  }

  const settings = readSeoSettings(table);
  const sources = await loadSeoSources(
    supabase,
    table.tenant_id,
    settings,
    seoPart,
  );
  const gaTableId = sources.gaTable?.id;
  const [gaRecords, gscBundle] = await Promise.all([
    seoPart === "gsc" || !gaTableId
      ? Promise.resolve([] as Array<StoredRow>)
      : fetchGaRecordsForSeoChart(supabase, gaTableId),
    seoPart === "core"
      ? Promise.resolve(NO_GSC)
      : loadGscBundle(supabase, {
          siteUrl: await resolveEffectiveGscSite(supabase, settings, sources),
          tenants: sources.tenants,
          targetClientId: settings.targetClientId,
          gscTableId: sources.gscTable?.id ?? null,
          liveGsc: request.liveGsc,
        }),
  ]);

  const body =
    seoPart === "gsc"
      ? JSON.stringify({
          gsc_records: gscBundle.gscRecords,
          gsc_multi_period: gscBundle.gscMultiPeriod,
          gsc_synced_at: gscBundle.gscSyncedAt,
        })
      : JSON.stringify(
          await buildSeoPayload(supabase, table, {
            ...sources,
            agencyName: request.agencyName,
            fields: request.fields,
            targetClientId: settings.targetClientId,
            gaRecords,
            gscBundle,
          }),
        );
  await writeSeoShareCache(supabase, cacheKey, body);
  return seoShareResponse(body, "MISS");
}

/** One cache entry per share and requested part. */
function seoCacheKey(shareToken: string, seoPart: string | null): string {
  if (seoPart === "gsc") {
    return `${shareToken}:gsc`;
  }
  if (seoPart === "core") {
    return `${shareToken}:core`;
  }
  return shareToken;
}

/** The cached body with the table's live settings, or null to rebuild it. */
async function readCachedSeoShare(
  supabase: ShareDb,
  table: ShareTable,
  cacheKey: string,
): Promise<Response | null> {
  const cachedSeoBody = await readSeoShareCache(supabase, cacheKey);
  const publicCachedBody = cachedSeoBody
    ? toPublicCachedShareBody(cachedSeoBody, table.integration_settings)
    : null;
  if (cachedSeoBody && !publicCachedBody) {
    console.warn("Unreadable cached SEO share body, rebuilding:", table.id);
  }
  return publicCachedBody ? seoShareResponse(publicCachedBody, "HIT") : null;
}

/** The linked GSC site, else the GSC table's site, else the client's mapped site. */
async function resolveEffectiveGscSite(
  supabase: ShareDb,
  settings: SeoSettings,
  sources: SeoSources,
): Promise<string | null> {
  const { targetClientId, targetDomain, linkedGscSiteUrl } = settings;
  return (
    linkedGscSiteUrl ||
    sources.gscTable?.integration_settings?.siteUrl ||
    (targetClientId
      ? await resolveGscSiteForClient(
          supabase,
          sources.tenants,
          targetClientId,
          linkedGscSiteUrl || targetDomain || sources.context.clientWebsite,
        )
      : null)
  );
}
