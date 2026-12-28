/**
 * The last change to each Google Ads campaign, read from the account's change history
 * (`change_event`), for the pulse's "last change" column. Stored on the report's settings as
 * `last_campaign_changes` by the operational check.
 *
 * Google keeps change events for 30 days and requires a date range inside them and a LIMIT;
 * change times come in the account's time zone with no offset, so they are converted to UTC.
 */
import { zonedToUtc } from "../_shared/time/zoned-to-utc.ts";

export type CampaignChange = { at: string; type: string | null };

export type Search = (query: string) => Promise<Array<GaqlBatch>>;

type GaqlBatch = { results?: Array<GaqlRow> };

type GaqlRow = {
  customer?: { timeZone?: string };
  changeEvent?: {
    changeDateTime?: string;
    changeResourceType?: string;
    campaign?: string;
  };
};

const CHANGE_DAYS = 29;
const CHANGE_LIMIT = 2000;

/**
 * Each campaign's newest change in the last 29 days, or null when Google's answer could not
 * be read, so the stored value stays.
 */
export async function readCampaignChanges(
  search: Search,
  now = new Date(),
): Promise<Record<string, CampaignChange> | null> {
  try {
    const zoneBatches = await search(
      "SELECT customer.time_zone FROM customer LIMIT 1",
    );
    const timeZone =
      zoneBatches[0]?.results?.[0]?.customer?.timeZone || "Asia/Jerusalem";
    const batches = await search(changeEventQuery(now));
    return latestByCampaign(batches, timeZone);
  } catch (error) {
    console.error(
      "[sync-google-ads-data] change history read failed:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}

/** The GAQL for the newest change events of the last 29 days. */
export function changeEventQuery(now: Date): string {
  const day = 86400000;
  const start = new Date(now.getTime() - CHANGE_DAYS * day);
  const end = new Date(now.getTime() + day);
  return `
    SELECT
      change_event.change_date_time,
      change_event.change_resource_type,
      change_event.campaign
    FROM change_event
    WHERE change_event.change_date_time >= '${isoDate(start)}'
      AND change_event.change_date_time <= '${isoDate(end)}'
    ORDER BY change_event.change_date_time DESC
    LIMIT ${CHANGE_LIMIT}
  `;
}

/** The newest change per campaign id; account-level changes name no campaign and are skipped. */
export function latestByCampaign(
  batches: Array<GaqlBatch>,
  timeZone: string,
): Record<string, CampaignChange> {
  const changes: Record<string, CampaignChange> = {};
  for (const row of batches.flatMap((batch) => batch.results || [])) {
    const event = row.changeEvent;
    const campaignId = event?.campaign?.split("/").at(-1);
    const at = event?.changeDateTime
      ? zonedToUtc(event.changeDateTime, timeZone)
      : null;
    if (!campaignId || !at) {
      continue;
    }
    if (!changes[campaignId] || at > changes[campaignId].at) {
      changes[campaignId] = { at, type: event?.changeResourceType || null };
    }
  }
  return changes;
}

/** YYYY-MM-DD in UTC. */
function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
