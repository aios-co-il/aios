import type { ClientRow, CronDb, LatestReport } from "../context.ts";

/**
 * The newest ahrefs_reports row per client. The cron runs for every tenant,
 * so it reads by the client ids of the SEO tables it found.
 */
export async function loadLatestReports(
  supabase: CronDb,
  clientIds: Array<string>,
): Promise<Map<string, LatestReport>> {
  const latestReportByClient = new Map<string, LatestReport>();
  if (clientIds.length === 0) {
    return latestReportByClient;
  }
  const { data: reportRows } = await supabase
    .from("ahrefs_reports")
    .select("client_id, domain, received_at")
    .in("client_id", clientIds)
    .order("received_at", { ascending: false });
  for (const row of reportRows || []) {
    if (row.client_id && !latestReportByClient.has(row.client_id)) {
      latestReportByClient.set(row.client_id, row);
    }
  }
  return latestReportByClient;
}

/** The clients of the SEO tables, by id. */
export async function loadClients(
  supabase: CronDb,
  clientIds: Array<string>,
): Promise<Map<string, ClientRow>> {
  const clientRows = new Map<string, ClientRow>();
  if (clientIds.length === 0) {
    return clientRows;
  }
  const { data: clients } = await supabase
    .from("clients")
    .select("id, name, website, ahrefs_domain")
    .in("id", clientIds);
  for (const c of clients || []) {
    if (c.id) {
      clientRows.set(c.id, c);
    }
  }
  return clientRows;
}
