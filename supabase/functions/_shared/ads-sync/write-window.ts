/**
 * Database side of the ads report syncs: replace one fetched window in
 * crm_records (level-plan.ts decides what may be replaced).
 *
 * The clients are duck-typed so the same code runs with supabase-js in Deno and
 * with an in-memory fake in the Deno tests.
 */
import { resolvePruneRange, type SyncWindow } from "../report-sync-window.ts";
import { finalizeSyncOutcome, planLevelWrite } from "./level-plan.ts";
import { type AdsEntityLevel } from "./levels.ts";
import type { SyncOutcome } from "./outcome.ts";
import { confirmEmptyPlan } from "./write-window/confirm-empty-plan.ts";
import {
  asSyncDbClient,
  type DbClients,
  type SyncClient,
  type SyncDbClient,
} from "./write-window/db-client.ts";
import { replacedLevelRecordsFilter } from "./write-window/replaced-filter.ts";

export type { SyncClient, SyncDbClient };
export { asSyncDbClient, confirmEmptyPlan, replacedLevelRecordsFilter };

type WindowClients = {
  deleteClient: SyncClient;
  insertClient?: SyncClient;
};

const INSERT_CHUNK = 500;

/**
 * One fetched window, end to end: decide what may be replaced (planLevelWrite,
 * confirmEmptyPlan), replace it, and return the run's outcome.
 */
export async function syncAdsWindow(
  clients: WindowClients,
  input: {
    tableId: string;
    tenantId: string;
    createdBy?: string | null;
    window: SyncWindow;
    records: Array<{ date?: unknown }>;
    levelCounts: Partial<Record<AdsEntityLevel, number>>;
    levelErrors?: Partial<Record<AdsEntityLevel, string | null | undefined>>;
    source: string;
    at?: string;
  },
): Promise<SyncOutcome> {
  const db: DbClients = {
    deleteClient: asSyncDbClient(clients.deleteClient),
    insertClient: clients.insertClient && asSyncDbClient(clients.insertClient),
  };
  const plan = await confirmEmptyPlan(db.deleteClient, {
    tableId: input.tableId,
    window: input.window,
    plan: planLevelWrite(input),
  });
  const written = plan.write
    ? await writeAdsWindow(db, { ...input, levelsOk: plan.levelsOk })
    : null;
  return finalizeSyncOutcome(plan, written, {
    source: input.source,
    at: input.at,
  });
}

/**
 * Replace the window's rows for `levelsOk` with `records`. Stops at the first
 * error: a failed delete inserts nothing (no duplicates), a failed insert chunk
 * reports how many rows made it in. The delete is scoped by table_id only on
 * purpose: rows left under a previous tenant_id (shared-agency tables) must be
 * swept, or they inflate the report totals forever.
 */
export async function writeAdsWindow(
  clients: DbClients,
  input: {
    tableId: string;
    tenantId: string;
    createdBy?: string | null;
    window: SyncWindow;
    records: Array<{ date?: unknown }>;
    levelsOk: ReadonlyArray<AdsEntityLevel>;
    chunkSize?: number;
  },
): Promise<{ inserted: number; error?: string }> {
  const { pruneStart, pruneEnd } = resolvePruneRange(
    input.window,
    input.records,
  );
  const { error: deleteError } = await clients.deleteClient
    .from("crm_records")
    .delete()
    .eq("table_id", input.tableId)
    .or(replacedLevelRecordsFilter(pruneStart, pruneEnd, input.levelsOk));
  if (deleteError) {
    return { inserted: 0, error: `delete: ${deleteError.message || "error"}` };
  }

  const insertClient = clients.insertClient || clients.deleteClient;
  const rows = input.records.map((record) => ({
    table_id: input.tableId,
    tenant_id: input.tenantId,
    created_by: input.createdBy ?? null,
    data: record,
  }));
  const chunk = input.chunkSize || INSERT_CHUNK;
  let inserted = 0;
  for (let i = 0; i < rows.length; i += chunk) {
    const slice = rows.slice(i, i + chunk);
    const { error } = await insertClient.from("crm_records").insert(slice);
    if (error) {
      return { inserted, error: `insert: ${error.message || "error"}` };
    }
    inserted += slice.length;
  }
  return { inserted };
}
