import { supabase } from "@/integrations/supabase/client";
import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import { jsonObject } from "@functions/_shared/pulse/json.ts";
import type { PulseCampaignDeliveryHint, PulseCampaignTable } from "./types";

export function pulseMetaTablesNeedingDeliveryHints(
  rows: Array<PulseCampaignGoalRow>,
  tables: Array<PulseCampaignTable>,
): Array<string> {
  const metaTableIds = new Set(
    tables
      .filter(
        (table) =>
          table.integration_type === "facebook_insights" ||
          table.integration_type === "facebook_ecommerce",
      )
      .map((table) => table.id),
  );
  const needsHint = new Set<string>();
  for (const row of rows) {
    if (!metaTableIds.has(row.table_id)) {
      continue;
    }
    if (row.delivery_status && row.delivery_status !== "unknown") {
      continue;
    }
    needsHint.add(row.table_id);
  }
  return Array.from(needsHint);
}

const DELIVERY_HINT_PAGE = 1000;

const DELIVERY_HINT_MAX = 8000;

const DELIVERY_HINT_TABLE_CHUNK = 15;

/** Latest effective_status per campaign — 7-day window only (not full pulse trend). */
export async function fetchPulseCampaignDeliveryHints(
  tableIds: Array<string>,
  lookbackStart: string,
): Promise<Array<PulseCampaignDeliveryHint>> {
  if (!tableIds.length) {
    return [];
  }
  const hints: Array<PulseCampaignDeliveryHint> = [];
  for (
    let offset = 0;
    offset < tableIds.length;
    offset += DELIVERY_HINT_TABLE_CHUNK
  ) {
    const chunk = tableIds.slice(offset, offset + DELIVERY_HINT_TABLE_CHUNK);
    for (let from = 0; from < DELIVERY_HINT_MAX; from += DELIVERY_HINT_PAGE) {
      const to = from + DELIVERY_HINT_PAGE - 1;
      const { data, error } = await supabase
        .from("crm_records")
        .select("table_id, data")
        .in("table_id", chunk)
        .filter("data->>date", "gte", lookbackStart)
        .range(from, to);
      if (error) {
        throw error;
      }
      if (!data?.length) {
        break;
      }
      for (const record of data) {
        const dataRow = jsonObject(record.data) ?? {};
        const campaignId = dataRow.campaign_id || dataRow.campaignId;
        const date = typeof dataRow.date === "string" ? dataRow.date : null;
        if (!campaignId || !date) {
          continue;
        }
        if (
          String(dataRow.entity_level || "campaign").toLowerCase() !==
          "campaign"
        ) {
          continue;
        }
        hints.push({
          table_id: record.table_id,
          campaign_id: String(campaignId),
          effective_status: dataRow.effective_status
            ? String(dataRow.effective_status)
            : null,
          date,
        });
      }
      if (data.length < DELIVERY_HINT_PAGE) {
        break;
      }
    }
  }
  const latest = new Map<string, PulseCampaignDeliveryHint>();
  for (const hint of hints) {
    const key = `${hint.table_id}:${hint.campaign_id}`;
    const prev = latest.get(key);
    if (!prev || hint.date > prev.date) {
      latest.set(key, hint);
    }
  }
  return Array.from(latest.values());
}
