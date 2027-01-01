/** Budget changes of a Google Ads account, from its change history (read only). */
import {
  type GoogleAuth,
  type GoogleRequestOptions,
  type GoogleRow,
  googleSearch,
} from "../../../_shared/reconcile/google-api.ts";
import { APP_TIME_ZONE } from "../../../_shared/time/zoned-clock.ts";
import { zonedToUtc } from "../../../_shared/time/zoned-to-utc.ts";
import type { BudgetEvent } from "./types.ts";

/** Google answers a change history query only with a LIMIT, 10,000 at most. */
const CHANGE_LIMIT = 10_000;

const DAY_MS = 86_400_000;
const MICROS = 1_000_000;

/**
 * The account's budget changes since `since` (Google keeps 30 days). The
 * campaigns and the account's zone are read only when there are changes.
 */
export async function readGoogleBudgetEvents(
  auth: GoogleAuth,
  customerId: string,
  range: { since: Date; now: Date },
  opts: GoogleRequestOptions,
): Promise<Array<BudgetEvent>> {
  const changes = await googleSearch(
    auth,
    customerId,
    changeQuery(range.since, range.now),
    opts,
  );
  if (!changes.length) {
    return [];
  }
  const campaigns = await googleSearch(auth, customerId, CAMPAIGNS_QUERY, opts);
  return googleBudgetEvents(changes, campaigns);
}

/**
 * Change rows, newest first, as budget changes, oldest first: the times are cut
 * to the second, so only this order tells two changes of one second apart.
 */
export function googleBudgetEvents(
  changes: Array<GoogleRow>,
  campaigns: Array<GoogleRow>,
): Array<BudgetEvent> {
  const customer = campaigns[0]?.customer;
  const zone = customer?.timeZone || APP_TIME_ZONE;
  return changes
    .toReversed()
    .flatMap(({ changeEvent: change }): Array<BudgetEvent> => {
      const budget = change?.changeResourceName;
      const from = change?.oldResource?.campaignBudget?.amountMicros;
      const to = change?.newResource?.campaignBudget?.amountMicros;
      const at = zonedToUtc(change?.changeDateTime ?? "", zone);
      if (!budget || from === undefined || to === undefined || !at) {
        return [];
      }
      const using = campaigns.filter(
        (row) => row.campaign?.campaignBudget === budget,
      );
      const email = change?.userEmail?.toLowerCase() || null;
      return [
        {
          objectId: budget.split("/").at(-1) ?? budget,
          objectName: budgetName(using),
          loggedIds: using.map((row) => String(row.campaign?.id)),
          at,
          from: Number(from) / MICROS,
          to: Number(to) / MICROS,
          currency: customer?.currencyCode ?? "",
          lifetime: false,
          actorKey: email && `google:${email}`,
          actorName: email,
          via: change?.clientType || null,
        },
      ];
    });
}

/** The campaign the budget pays for; a shared budget names the first and counts the rest. */
function budgetName(using: Array<GoogleRow>): string {
  const [first] = using;
  if (!first) {
    return "קמפיין שהוסר";
  }
  const name = first.campaign?.name || String(first.campaign?.id);
  return using.length > 1 ? `${name} ועוד ${using.length - 1}` : name;
}

const CAMPAIGNS_QUERY =
  "SELECT customer.time_zone, customer.currency_code, campaign.id, " +
  "campaign.name, campaign.campaign_budget FROM campaign " +
  "WHERE campaign.status != 'REMOVED'";

/** Updates of campaign budgets in the range; the end is tomorrow, since the days are the account's. */
function changeQuery(since: Date, now: Date): string {
  const end = new Date(now.getTime() + DAY_MS);
  return (
    "SELECT change_event.change_date_time, change_event.user_email, " +
    "change_event.client_type, change_event.change_resource_name, " +
    "change_event.old_resource, change_event.new_resource FROM change_event " +
    `WHERE change_event.change_date_time >= '${isoDate(since)}' ` +
    `AND change_event.change_date_time <= '${isoDate(end)}' ` +
    "AND change_event.change_resource_type = 'CAMPAIGN_BUDGET' " +
    "AND change_event.resource_change_operation = 'UPDATE' " +
    `ORDER BY change_event.change_date_time DESC LIMIT ${CHANGE_LIMIT}`
  );
}

/** YYYY-MM-DD in UTC. */
function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
