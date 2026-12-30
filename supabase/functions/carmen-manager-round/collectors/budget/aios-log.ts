/** The budget changes AIOS itself made for the tenant, from its action log. */
import { throwIf } from "../../../_shared/manager-round/db-error.ts";
import { asRecord } from "../../../_shared/reconcile/json.ts";
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import type { BudgetEvent } from "./types.ts";

/** One logged budget change: what it changed, when, and the amounts it set (major units). */
export type LoggedChange = {
  objectId: string;
  at: number;
  amounts: Array<number>;
};

const BUDGET_ACTIONS = ["fb_update_budget", "gads_update_budget"];

/** How far the log's time may be from the platform's for the same change. */
const MATCH_MS = 30 * 60_000;

/** The tenant's logged budget changes since `since`. */
export async function loadLoggedChanges(
  db: Pick<DbClient, "from">,
  tenantId: string,
  since: Date,
): Promise<Array<LoggedChange>> {
  const { data, error } = await db
    .from("agent_action_log")
    .select("created_at, action_details")
    .eq("tenant_id", tenantId)
    .in("action_type", BUDGET_ACTIONS)
    .eq("status", "success")
    .gte("created_at", new Date(since.getTime() - MATCH_MS).toISOString());
  throwIf(error, "agent_action_log");
  return (data ?? []).flatMap((row) => {
    const details = asRecord(row.action_details);
    const request = asRecord(details.request);
    const objectId =
      request.entity_id ?? request.campaign_id ?? details.campaign_id;
    return objectId
      ? [
          {
            objectId: String(objectId),
            at: Date.parse(row.created_at),
            amounts: [request.daily_budget, request.lifetime_budget]
              .filter((value) => value !== null && value !== undefined)
              .map(Number),
          },
        ]
      : [];
  });
}

/** True when the log holds this very change: same object, same new amount, about the same time. */
export function isLogged(
  event: BudgetEvent,
  log: ReadonlyArray<LoggedChange>,
): boolean {
  return log.some(
    (change) =>
      event.loggedIds.includes(change.objectId) &&
      Math.abs(change.at - Date.parse(event.at)) <= MATCH_MS &&
      change.amounts.some((amount) => Math.abs(amount - event.to) < 0.01),
  );
}
