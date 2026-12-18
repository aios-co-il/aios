/* eslint-disable @typescript-eslint/no-explicit-any */
import { buildClientSnapshot } from "../client/client-snapshot.ts";
import type { ClientPulseContext } from "../client/client-context.ts";
import { noDataSnapshot } from "../client/no-data-row.ts";

/**
 * One snapshot per client. A client that fails gets a no_data row, so every
 * active ppc_meta/ppc_google client stays in the pulse even when Meta timed
 * out or all its tables are paused.
 */
export async function buildSnapshots(
  clientContext: ClientPulseContext,
  clients: Array<any>,
): Promise<Array<any>> {
  const snapshots: Array<any> = [];
  for (const client of clients) {
    try {
      snapshots.push(await buildClientSnapshot(clientContext, client));
    } catch (clientError) {
      console.error(
        "[campaign-pulse] client failed — writing no_data row",
        client.id,
        clientError,
      );
      snapshots.push(noDataSnapshot(clientContext, client));
    }
  }
  return snapshots;
}

/**
 * Replaces the org's stored snapshots with `snapshots`: rows of clients no
 * longer in the pulse go, the rest are upserted. Returns the error message.
 */
export async function storeSnapshots(
  supabase: any,
  tenantId: string,
  snapshots: Array<any>,
): Promise<string | null> {
  const currentClientIds = snapshots.map((snapshot) => snapshot.client_id);
  let staleSnapshotsQuery = supabase
    .from("campaign_pulse_snapshots")
    .delete()
    .eq("tenant_id", tenantId);
  if (currentClientIds.length) {
    staleSnapshotsQuery = staleSnapshotsQuery.not(
      "client_id",
      "in",
      `(${currentClientIds.join(",")})`,
    );
  }
  const { error: staleSnapshotsError } = await staleSnapshotsQuery;
  if (staleSnapshotsError) {
    return staleSnapshotsError.message;
  }
  if (!snapshots.length) {
    return null;
  }
  const rows = snapshots.map((snapshot) =>
    withoutKeys(snapshot, [
      "client_name",
      "agency_name",
      "no_recent_client_call",
    ]),
  );
  let { error } = await supabase
    .from("campaign_pulse_snapshots")
    .upsert(rows, { onConflict: "tenant_id,client_id" });
  if (error && /last_client_call|campaign_breakdown/.test(error.message)) {
    // Additive columns may lag an Edge deployment — keep the legacy snapshot available.
    console.warn(
      "[campaign-pulse] additive snapshot columns missing, writing legacy rows",
    );
    const legacyRows = rows.map((row) =>
      withoutKeys(row, [
        "last_client_call_at",
        "last_client_call_by",
        "campaign_breakdown",
      ]),
    );
    const retry = await supabase
      .from("campaign_pulse_snapshots")
      .upsert(legacyRows, { onConflict: "tenant_id,client_id" });
    error = retry.error;
  }
  return error ? error.message : null;
}

/** A copy of `row` without `keys` (the display-only fields of a snapshot). */
function withoutKeys(row: any, keys: Array<string>): any {
  const copy = { ...row };
  for (const key of keys) {
    delete copy[key];
  }
  return copy;
}
