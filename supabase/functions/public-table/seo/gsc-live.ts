import {
  type GscKeywordRow,
  GSC_PERIOD_DEFINITIONS,
  fetchGscKeywordsFromApi,
  gscDateMinus,
  gscPeriodBounds,
  mapGscRowsToCrmRecords,
  resolveGscAccessToken,
} from "../../_shared/gscKeywords.ts";
import type { ShareDb } from "../http.ts";
import type { GscBundle } from "./gsc-bundle.ts";

/** How long a comparison period may take before it shows empty. */
const COMPARISON_TIMEOUT_MS = 4500;

/**
 * Reads the current 90 days and three comparison windows from the GSC API
 * into `bundle`. Does nothing without an access token; a failure is logged.
 */
export async function fetchLiveGsc(
  supabase: ShareDb,
  tenants: Array<string>,
  siteUrl: string,
  bundle: GscBundle,
) {
  try {
    const accessToken = await resolveGscAccessToken(supabase, tenants);
    if (!accessToken) {
      return;
    }
    const currentDef = GSC_PERIOD_DEFINITIONS.find(
      (p) => p.key === "current_90d",
    );
    if (!currentDef) {
      console.error("GSC period current_90d is not defined");
      return;
    }
    const { startDate, endDate } = gscPeriodBounds(currentDef);
    const [currentRows, pm, tm, yr] = await Promise.all([
      fetchGscKeywordsFromApi(
        accessToken,
        siteUrl,
        startDate,
        endDate,
        currentDef.maxRows,
      ),
      fetchComparison(accessToken, siteUrl, 58, 30),
      fetchComparison(accessToken, siteUrl, 118, 90),
      fetchComparison(accessToken, siteUrl, 393, 365),
    ]);

    if (currentRows.length > 0) {
      bundle.gscRecords = mapGscRowsToCrmRecords(currentRows);
    }
    bundle.gscMultiPeriod = { prevMonth: pm, threeMonth: tm, yearly: yr };
    bundle.gscSyncedAt = new Date().toISOString();
  } catch (e) {
    console.error("Error fetching live GSC keywords:", e);
  }
}

/** Up to 1,000 keywords between two day offsets, or none after the timeout. */
function fetchComparison(
  accessToken: string,
  siteUrl: string,
  startDaysAgo: number,
  endDaysAgo: number,
): Promise<Array<GscKeywordRow>> {
  return withTimeout(
    fetchGscKeywordsFromApi(
      accessToken,
      siteUrl,
      gscDateMinus(startDaysAgo),
      gscDateMinus(endDaysAgo),
      1000,
    ),
    COMPARISON_TIMEOUT_MS,
    [] as Array<GscKeywordRow>,
  );
}

/** The promise's value, or `fallback` once `ms` pass. */
function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallback: T,
): Promise<T> {
  return Promise.race<T>([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}
