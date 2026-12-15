import { type AdsTable, pause, type TableResult } from "../context.ts";
import { type DirectRun, syncOne } from "./sync-one.ts";

const DIRECT_CHUNK = 3;
const CHUNK_GAP_MS = 1200;
const RETRY_GAP_MS = 20000;

/**
 * Syncs the batch three tables at a time, then gives the tables the runtime
 * rate-limited one retry pass (rare at this concurrency); appends one result
 * per table to `results`.
 */
export async function runDirectBatch(
  run: DirectRun,
  batch: Array<AdsTable>,
  results: Array<TableResult>,
): Promise<void> {
  const rateLimitedTables = await runInChunks(run, batch, results);
  if (rateLimitedTables.length === 0) {
    return;
  }
  await pause(RETRY_GAP_MS);
  const stillFailing = await runInChunks(run, rateLimitedTables, results);
  for (const table of stillFailing) {
    results.push({
      table: table.name,
      status: "error",
      source: "direct_api",
      reason: "rate limited (after retry)",
    });
  }
}

/** One pass over the tables; returns the rate-limited ones. */
async function runInChunks(
  run: DirectRun,
  batch: Array<AdsTable>,
  results: Array<TableResult>,
): Promise<Array<AdsTable>> {
  const retryable: Array<AdsTable> = [];
  for (let i = 0; i < batch.length; i += DIRECT_CHUNK) {
    const chunk = batch.slice(i, i + DIRECT_CHUNK);
    const outcomes = await Promise.all(
      chunk.map(async (table): Promise<TableResult | null> => {
        const r = await syncOne(run, table);
        if (r.ok) {
          return { table: table.name, status: "synced", source: "direct_api" };
        }
        if (r.rateLimited) {
          retryable.push(table);
          return null;
        }
        return {
          table: table.name,
          status: "error",
          source: "direct_api",
          reason: r.reason,
        };
      }),
    );
    for (const o of outcomes) {
      if (o) {
        results.push(o);
      }
    }
    if (i + DIRECT_CHUNK < batch.length) {
      await pause(CHUNK_GAP_MS);
    }
  }
  return retryable;
}
