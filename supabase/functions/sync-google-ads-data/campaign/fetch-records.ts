import type { AdsEntityLevel } from "../../_shared/ads-sync/levels.ts";
import { jsonResponse, type SyncDb } from "../context.ts";
import {
  detectGoogleAdsError,
  googleAdsErrorBody,
  isManagerAccountError,
} from "../google-ads-errors.ts";
import { parseGaqlResults } from "../gaql/parse.ts";
import { adGroupQuery, adQuery, campaignQuery } from "../gaql/queries.ts";
import { type AdsApi, asBatches, runGaqlSearch } from "../gaql/search.ts";
import type { GoogleAdsRecord } from "../record.ts";
import type { SyncTarget } from "../request/table.ts";
import { patchIntegrationSettings } from "../settings-patch.ts";
import { firstCampaignSearch } from "./first-search.ts";
import { discoverManager } from "./mcc-discovery.ts";

/** The fetched rows; a failed ad group / ad query keeps that level's stored rows (syncAdsWindow). */
export type FetchedRecords = {
  records: Array<GoogleAdsRecord>;
  levelErrors: Partial<Record<AdsEntityLevel, string>>;
};

type RecordFailure = (message: string) => Promise<void>;

/**
 * Campaign, ad group and ad rows for the window (like Ads Manager tabs), or
 * the response for a revoked connection or a Google error (recorded as failed).
 */
export async function fetchReportRecords(
  admin: SyncDb,
  api: AdsApi,
  target: SyncTarget,
  window: { startDate: string; endDate: string },
  recordFailure: RecordFailure | null,
): Promise<FetchedRecords | Response> {
  const { startDate: startIso, endDate: endIso } = window;
  const query = campaignQuery(startIso, endIso);
  const first = await firstCampaignSearch(admin, api, query, {
    id: target.table.id,
    settings: target.settings,
    window: `${startIso}..${endIso}`,
  });
  // Still 401 after a refresh attempt: the refresh token is bad or revoked.
  if (first.status === 401) {
    await recordFailure?.("needs_reauth");
    return jsonResponse(
      {
        error: "needs_reauth",
        message: "החיבור ל-Google Ads בוטל או פג תוקף. יש לחבר מחדש.",
      },
      401,
    );
  }

  let searchData = first.data;
  const initialError = detectGoogleAdsError(searchData);
  // A manager account never returns metrics, so skip MCC discovery, which
  // cannot change the outcome, and tell the user which account to pick.
  if (initialError && isManagerAccountError(initialError)) {
    return await googleAdsFailure(initialError, api.customerId, recordFailure);
  }
  if (initialError && !target.settings.manager_id) {
    const found = await discoverManager(
      admin,
      api,
      target.table.tenant_id,
      query,
    );
    if (found) {
      searchData = found.data;
      api.loginCustomerId = found.mcc;
      // Saved for future syncs without wiping other settings.
      await patchIntegrationSettings(
        admin,
        target.table.id,
        { manager_id: found.mcc },
        target.settings,
      );
    }
  }
  const finalError = detectGoogleAdsError(searchData);
  if (finalError) {
    return await googleAdsFailure(finalError, api.customerId, recordFailure);
  }

  const batchesArr = asBatches(searchData);
  console.log(
    `[sync-google-ads] campaign batches received: ${batchesArr.length}`,
  );
  const records = parseGaqlResults(batchesArr, "campaign");
  const levelErrors: FetchedRecords["levelErrors"] = {};
  /** One lower level's rows; a failure is recorded in levelErrors, not thrown. */
  async function fetchLowerLevel(
    levelQuery: string,
    level: "adset" | "ad",
  ): Promise<Array<GoogleAdsRecord>> {
    try {
      return parseGaqlResults(await runGaqlSearch(api, levelQuery), level);
    } catch (levelErr) {
      const message =
        levelErr instanceof Error ? levelErr.message : String(levelErr);
      levelErrors[level] = message;
      console.warn(
        `[sync-google-ads] ${level} query failed (non-fatal):`,
        message,
      );
      return [];
    }
  }
  // Independent queries, run at once after the campaign query settled loginCustomerId.
  const [adGroupRows, adRows] = await Promise.all([
    fetchLowerLevel(adGroupQuery(startIso, endIso), "adset"),
    fetchLowerLevel(adQuery(startIso, endIso), "ad"),
  ]);
  records.push(...adGroupRows, ...adRows);
  console.log(
    `[sync-google-ads] ad group rows: ${adGroupRows.length}, ad rows: ${adRows.length}`,
  );
  console.log(`[sync-google-ads] total records parsed: ${records.length}`);
  return { records, levelErrors };
}

/** Records the run as failed and answers with the reason the user can act on. */
async function googleAdsFailure(
  error: Record<string, unknown>,
  customerId: string,
  recordFailure: RecordFailure | null,
): Promise<Response> {
  console.error("Google Ads API error:", error);
  const body = googleAdsErrorBody(error, customerId);
  await recordFailure?.(`Google Ads API error: ${body.message}`);
  return jsonResponse(body, 400);
}
