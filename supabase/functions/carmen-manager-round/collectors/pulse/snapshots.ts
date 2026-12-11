/**
 * The freshest pulse snapshot of each client of the tenant (or only
 * `clientIds`), as the instant-alert planner reads it, with the client's name.
 */
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { throwIf } from "../../../_shared/manager-round/db-error.ts";
import type { PulseSnapshotAlertInput } from "../../../_shared/pulse-instant-alerts.ts";

/** A snapshot with the time it was computed. */
export type PulseSnapshot = PulseSnapshotAlertInput & { calculated_at: string };

/** A snapshot older than this is stale: its exceptions are not current. */
export const SNAPSHOT_MAX_AGE_MS = 36 * 60 * 60 * 1000;

/** The newest snapshot per client computed in the last SNAPSHOT_MAX_AGE_MS. */
export async function loadLatestSnapshots(
  db: DbClient,
  input: { tenantId: string; now: Date; clientIds: Array<string> | null },
): Promise<Array<PulseSnapshot>> {
  let query = db
    .from("campaign_pulse_snapshots")
    .select("client_id, agency_id, calculated_at, campaign_breakdown")
    .eq("tenant_id", input.tenantId)
    .gte(
      "calculated_at",
      new Date(input.now.getTime() - SNAPSHOT_MAX_AGE_MS).toISOString(),
    )
    .order("calculated_at", { ascending: false })
    .limit(5000);
  if (input.clientIds) {
    query = query.in("client_id", input.clientIds);
  }
  const { data, error } = await query;
  throwIf(error, "pulse snapshots read failed");
  const latest = new Map<string, PulseSnapshot>();
  for (const row of data ?? []) {
    if (!latest.has(row.client_id)) {
      latest.set(row.client_id, {
        client_id: row.client_id,
        agency_id: row.agency_id,
        calculated_at: row.calculated_at,
        campaign_breakdown: Array.isArray(row.campaign_breakdown)
          ? (row.campaign_breakdown as PulseSnapshotAlertInput["campaign_breakdown"])
          : [],
      });
    }
  }
  return await withClientNames(db, input.tenantId, [...latest.values()]);
}

/** Adds each snapshot's client name, read in the tenant. */
async function withClientNames(
  db: DbClient,
  tenantId: string,
  snapshots: Array<PulseSnapshot>,
): Promise<Array<PulseSnapshot>> {
  if (!snapshots.length) {
    return snapshots;
  }
  const { data, error } = await db
    .from("clients")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .in(
      "id",
      snapshots.map((snapshot) => snapshot.client_id),
    );
  throwIf(error, "pulse snapshot client names read failed");
  const names = new Map((data ?? []).map((client) => [client.id, client.name]));
  return snapshots.map((snapshot) => ({
    ...snapshot,
    client_name: names.get(snapshot.client_id) ?? null,
  }));
}
