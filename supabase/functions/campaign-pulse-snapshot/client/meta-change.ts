/* eslint-disable @typescript-eslint/no-explicit-any */
import { cachedLastMetaActivity } from "../../_shared/fbInsights.ts";
import { fetchLastMetaCampaignActivity } from "../../_shared/fb-insights/lastActivity.ts";

/** Live Meta activity reads one run may make; the rest are marked skipped. */
const MAX_META_ACTIVITY_CALLS = 25;

/** The client's last Meta campaign change, as the snapshot stores it. */
export type LastMetaChange = {
  at: string | null;
  type: string | null;
  actor: string | null;
  object: string | null;
  availability: string;
};

/**
 * The last change on the client's Meta ad account: cached on its report
 * table, else read live while the run's budget lasts.
 */
export async function lastMetaChangeOf(
  activeTables: Array<any>,
  metaToken: string | null,
  budget: { calls: number },
): Promise<LastMetaChange> {
  const metaTable = activeTables.find(
    (table: any) =>
      table.integration_type === "facebook_insights" ||
      table.integration_type === "facebook_ecommerce",
  );
  const tableSettings = metaTable?.integration_settings || {};
  const adAccountId =
    tableSettings.ad_account_id ||
    tableSettings.account_id ||
    tableSettings.meta_account_id ||
    null;
  let lastMetaChange = {
    at: null as string | null,
    type: null as string | null,
    actor: null as string | null,
    object: null as string | null,
    availability: "not_applicable",
  };
  if (metaTable) {
    const cachedActivity = cachedLastMetaActivity(tableSettings);
    if (cachedActivity) {
      lastMetaChange = cachedActivity;
    } else if (
      adAccountId &&
      metaToken &&
      budget.calls < MAX_META_ACTIVITY_CALLS
    ) {
      budget.calls += 1;
      lastMetaChange = await fetchLastMetaCampaignActivity(
        metaToken,
        adAccountId,
      );
    } else if (adAccountId && metaToken) {
      lastMetaChange = {
        at: null,
        type: null,
        actor: null,
        object: null,
        availability: "meta_api_skipped_budget",
      };
    } else {
      lastMetaChange = await fetchLastMetaCampaignActivity(
        metaToken,
        adAccountId,
      );
    }
  }
  return lastMetaChange;
}
