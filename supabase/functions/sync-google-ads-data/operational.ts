import type { OperationalCampaignState } from "../_shared/campaign-operational-health.ts";
import { jsonResponse, type SyncDb } from "./context.ts";
import type { GaqlBatch } from "./gaql/parse.ts";
import { STATUS_QUERY } from "./gaql/queries.ts";
import { type AdsApi, runGaqlSearch } from "./gaql/search.ts";
import { operationalSettingsPatch } from "./operational-patch.ts";
import { recordGoogleFindings } from "./record-google-findings.ts";
import type { SyncTarget } from "./request/table.ts";
import { patchIntegrationSettings } from "./settings-patch.ts";

/**
 * The operational-only scan: each campaign's status and last change for the
 * pulse, and the Google findings of David's status rules. Writes no report rows.
 */
export async function runOperationalScan(
  admin: SyncDb,
  api: AdsApi,
  target: SyncTarget,
): Promise<Response> {
  const { table, settings, customerId } = target;
  // David's status rules cover an active report of a client only.
  if (table.campaign_active === false || !table.client_id) {
    return jsonResponse({
      success: true,
      operational_only: true,
      skipped: "report_inactive",
    });
  }
  /** One GAQL query on the account. */
  function search(query: string) {
    return runGaqlSearch(api, query);
  }
  const batches = await search(STATUS_QUERY);
  const campaigns = campaignStates(batches);
  const checkedAt = new Date().toISOString();
  // The pulse reads each campaign's status and last change from these (Google
  // rows carry neither). An answer that did not parse keeps the stored value.
  const patch = await operationalSettingsPatch(search, {
    checkedAt,
    campaigns: batches.length ? campaigns : null,
  });
  await patchIntegrationSettings(admin, table.id, patch, settings);
  // An answer that did not parse reads as no batches: judge nothing rather
  // than report "nothing live" and close every open alert.
  const alerts = batches.length
    ? await recordGoogleFindings({
        tenantId: table.tenant_id,
        clientId: table.client_id,
        customerId: String(customerId),
        campaigns,
      })
    : { created: 0, resolved: 0 };

  return jsonResponse({
    success: true,
    operational_only: true,
    campaigns_scanned: campaigns.length,
    alerts_created: alerts.created,
    alerts_resolved: alerts.resolved,
    checked_at: checkedAt,
  });
}

/** Each campaign with an id, as the status rules read it. */
function campaignStates(
  batches: Array<GaqlBatch>,
): Array<OperationalCampaignState> {
  return batches.flatMap((batch) =>
    (batch.results || [])
      .map((result) => ({
        id: String(result.campaign?.id || ""),
        name: String(result.campaign?.name || result.campaign?.id || ""),
        status: String(result.campaign?.status || ""),
        primary_status: result.campaign?.primaryStatus || null,
        primary_status_reasons: result.campaign?.primaryStatusReasons || [],
      }))
      .filter((campaign: OperationalCampaignState) => campaign.id),
  );
}
