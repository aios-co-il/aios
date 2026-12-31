// One cron run (every minute by pg_cron):
//   1. promotes due 'scheduled' broadcasts to 'sending'
//   2. marks one-offs with nothing pending 'sent'
//   3. for each broadcast with pending recipients, sends a small paced batch
//      (jittered gap between sends = anti-ban), respecting daily_cap
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { isStream } from "../types.ts";
import { countRecipients, markSent } from "./recipient-counts.ts";
import { MAX_RUN_MS } from "./send-queue.ts";
import {
  workBroadcast,
  type BroadcastSummary,
  type RunClock,
} from "./work-broadcast.ts";

/** Runs the dispatch; one summary entry per broadcast worked. */
export async function dispatchRun(
  db: DbClient,
  startedAt: number,
): Promise<Array<BroadcastSummary>> {
  const nowIso = new Date().toISOString();
  const clock: RunClock = {
    startedAt,
    nowIso,
    startOfDayIso: nowIso.slice(0, 10) + "T00:00:00.000Z",
  };
  await db
    .from("broadcasts")
    .update({ status: "sending", started_at: nowIso })
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso);
  await finishIdleOneOffs(db, nowIso);

  // Only broadcasts with pending recipients, so idle automation streams do
  // not fill the window.
  const { data: sending, error } = await db.rpc(
    "broadcast_dispatch_candidates",
    { p_limit: 5 },
  );
  if (error) {
    throw error;
  }
  const summary: Array<BroadcastSummary> = [];
  for (const b of sending || []) {
    if (Date.now() - startedAt > MAX_RUN_MS) {
      break;
    }
    const entry = await workBroadcast(db, b, clock);
    if (entry) {
      summary.push(entry);
    }
    // The limit covers the whole run; the next one, a minute later, goes on.
    if (entry?.rateLimited) {
      break;
    }
  }
  return summary;
}

/** One-off broadcasts in 'sending' with nothing pending become 'sent'. */
async function finishIdleOneOffs(db: DbClient, nowIso: string) {
  // tenant-scope: the cron run works every tenant's broadcasts.
  const { data: maybeDone } = await db
    .from("broadcasts")
    .select("id, origin, audience_filter")
    .eq("status", "sending")
    .order("started_at", { ascending: true })
    .limit(200);
  for (const b of maybeDone || []) {
    if (isStream(b)) {
      continue;
    }
    const count = await countRecipients(db, b.id, "pending");
    if ((count ?? 0) === 0) {
      await markSent(db, b.id, nowIso);
    }
  }
}
