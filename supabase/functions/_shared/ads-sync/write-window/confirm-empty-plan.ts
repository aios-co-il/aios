import { CAMPAIGN_LEVEL_FILTER } from "../campaign-records.ts";
import { type LevelWritePlan } from "../level-plan.ts";
import type { SyncWindow } from "../../report-sync-window.ts";
import type { SyncDbClient } from "./db-client.ts";

/**
 * An empty fetch is a data problem only when the store already holds campaign
 * rows for those days: delivery does not un-happen, so the platform dropped data
 * (a hiccup) and the run stays `empty`. With nothing stored either, the platform
 * confirms there was no delivery in the window (Shabbat, a paused account, a
 * today-only window before the first impression): nothing to replace, and the run
 * is a clean `ok` with 0 rows. A failed check keeps `empty`. Scoped by table_id
 * only on purpose, like the delete in writeAdsWindow.
 */
export async function confirmEmptyPlan(
  client: SyncDbClient,
  input: { tableId: string; window: SyncWindow; plan: LevelWritePlan },
): Promise<LevelWritePlan> {
  if (input.plan.status !== "empty") {
    return input.plan;
  }
  const { startDate, endDate } = input.window;
  const { data, error } = await client
    .from("crm_records")
    .select("id")
    .eq("table_id", input.tableId)
    .or(
      `and(or(${CAMPAIGN_LEVEL_FILTER}),data->>date.gte.${startDate},data->>date.lte.${endDate})`,
    )
    .limit(1);
  if (error) {
    console.error(
      `[sync-outcome] empty-window check failed, run stays empty: ${error.message || "error"}`,
    );
    return input.plan;
  }
  return Array.isArray(data) && data.length === 0
    ? { ...input.plan, status: "ok" }
    : input.plan;
}
