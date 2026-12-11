import { recordDate } from "./alertMetrics";
import type { AlertRecord } from "./types";

/** Rows grouped by campaign id, name, or "unknown". */
export function groupRecordsByCampaign(
  records: Array<AlertRecord>,
): Record<string, Array<AlertRecord>> {
  const groups: Record<string, Array<AlertRecord>> = {};
  for (const record of records) {
    const campaignId = (record.data?.campaign_id ||
      record.data?.campaignId ||
      record.data?.campaign_name ||
      "unknown") as string;
    (groups[campaignId] ??= []).push(record);
  }
  return groups;
}

/** A campaign's display name, from its first row. */
export function campaignName(records: Array<AlertRecord>): string {
  const data = records[0]?.data;
  return (data?.campaign_name ||
    data?.campaignName ||
    data?.campaign_id ||
    "") as string;
}

/** The row with the latest report date (the first one on ties). */
export function latestRecord(records: Array<AlertRecord>): AlertRecord | null {
  if (records.length === 0) {
    return null;
  }
  return records.reduce(
    (latest, record) =>
      recordDate(record) > recordDate(latest) ? record : latest,
    records[0],
  );
}
