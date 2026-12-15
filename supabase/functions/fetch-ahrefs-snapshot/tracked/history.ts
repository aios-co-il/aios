import type { Json } from "../../_shared/database.types.ts";
import { mergeTrackedKeywordRows } from "../../_shared/gscPosition.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { normalizeDomain } from "../domain.ts";
import { isJsonObject } from "../json.ts";
import type { SnapshotClient } from "../request/client.ts";

/**
 * The tracked keywords with ranks kept from the client's earlier reports
 * (this domain's, else all of them). Rank Tracker can fail and leave a
 * keyword list with no positions.
 */
export async function fillTrackedFromHistory<T>(
  supabase: DbClient,
  client: SnapshotClient,
  domain: string,
  rows: Array<T>,
): Promise<Array<T>> {
  const { data: prevReports } = await supabase
    .from("ahrefs_reports")
    .select("report_data, domain")
    .eq("tenant_id", client.tenant_id)
    .eq("client_id", client.id)
    .order("report_date", { ascending: false })
    .limit(20);
  const all = prevReports || [];
  const sameDomain = all.filter((r) => normalizeDomain(r.domain) === domain);
  const history = sameDomain.length > 0 ? sameDomain : all;
  let filled: Array<unknown> = Array.isArray(rows) ? rows : [];
  for (const prev of history) {
    filled = mergeTrackedKeywordRows(trackedOf(prev?.report_data), filled);
  }
  // The merge keeps each row's own fields and adds stored ranks.
  return filled as Array<T>;
}

/** The tracked_keywords of a stored report_data. */
function trackedOf(reportData: Json | undefined): Json | undefined {
  return isJsonObject(reportData) ? reportData.tracked_keywords : undefined;
}
