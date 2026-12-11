// The report links a client already gets: the active shares of the tables and
// dashboards its enabled report schedules send. Nothing new is shared here,
// so a client sees only what its schedule already sends it.
import { reportShareUrl } from "../../report-share-url.ts";
import type { DbClient } from "../../supabase-clients.ts";

type LinksDb = Pick<DbClient, "from">;

/** At most this many links go in one answer. */
const MAX_LINKS = 3;

/** The public URLs of the clients' scheduled reports, newest share first. */
export async function clientReportLinks(
  db: LinksDb,
  tenantId: string,
  clientIds: Array<string>,
): Promise<Array<string>> {
  const { data, error } = await db
    .from("report_schedules")
    .select("target_type, table_id, dashboard_id")
    .eq("tenant_id", tenantId)
    .in("client_id", clientIds)
    .eq("enabled", true);
  if (error) {
    throw error;
  }
  const tableIds = ids(data ?? [], "table", "table_id");
  const dashboardIds = ids(data ?? [], "dashboard", "dashboard_id");
  const [tables, dashboards] = await Promise.all([
    activeTokens(db, "table", tenantId, tableIds),
    activeTokens(db, "dashboard", tenantId, dashboardIds),
  ]);
  return [
    ...tables.map((token) => reportShareUrl("table", token)),
    ...dashboards.map((token) => reportShareUrl("dashboard", token)),
  ].slice(0, MAX_LINKS);
}

type ScheduleTarget = {
  target_type: string;
  table_id: string | null;
  dashboard_id: string | null;
};

/** The distinct targets of one kind. */
function ids(
  rows: Array<ScheduleTarget>,
  kind: "table" | "dashboard",
  column: "table_id" | "dashboard_id",
): Array<string> {
  const found = rows
    .filter((row) => row.target_type === kind)
    .map((row) => row[column])
    .filter((id): id is string => Boolean(id));
  return [...new Set(found)];
}

/** One active share token per target, the newest, in the tenant. */
async function activeTokens(
  db: LinksDb,
  kind: "table" | "dashboard",
  tenantId: string,
  targetIds: Array<string>,
): Promise<Array<string>> {
  if (!targetIds.length) {
    return [];
  }
  const { data, error } =
    kind === "table"
      ? await db
          .from("table_shares")
          .select("share_token, target:table_id")
          .eq("tenant_id", tenantId)
          .eq("is_active", true)
          .in("table_id", targetIds)
          .order("created_at", { ascending: false })
      : await db
          .from("dashboard_shares")
          .select("share_token, target:dashboard_id")
          .eq("tenant_id", tenantId)
          .eq("is_active", true)
          .in("dashboard_id", targetIds)
          .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  const seen = new Set<string>();
  const tokens: Array<string> = [];
  for (const row of data ?? []) {
    if (!seen.has(row.target)) {
      seen.add(row.target);
      tokens.push(row.share_token);
    }
  }
  return tokens;
}
