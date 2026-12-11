// Counts of a broadcast's recipients, and the completion and stats writes.
import type { Json, TablesUpdate } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** Recipients of the broadcast, narrowed by `narrow`. */
export async function countRecipients(
  db: DbClient,
  broadcastId: string,
  narrow: "all" | "pending" | "failed" | "sent" | { sentSince: string },
): Promise<number | null> {
  // tenant-scope: rows of a broadcast the run already read.
  let query = db
    .from("broadcast_recipients")
    .select("id", { count: "exact", head: true })
    .eq("broadcast_id", broadcastId);
  if (typeof narrow === "object") {
    query = query.gte("sent_at", narrow.sentSince);
  } else if (narrow === "sent") {
    query = query.in("status", ["sent", "delivered", "read"]);
  } else if (narrow !== "all") {
    query = query.eq("status", narrow);
  }
  const { count } = await query;
  return count;
}

/** Marks the broadcast sent at `at`. */
export async function markSent(db: DbClient, broadcastId: string, at: string) {
  await db
    .from("broadcasts")
    .update({ status: "sent", completed_at: at })
    .eq("id", broadcastId);
}

/**
 * Saves total / sent / failed, keeping the delivered / opened / clicked that
 * resend-webhook owns, and completes a one-off with nothing pending.
 */
export async function refreshStats(
  db: DbClient,
  broadcastId: string,
  stream: boolean,
): Promise<number> {
  const totalCnt = await countRecipients(db, broadcastId, "all");
  const sentCnt = await countRecipients(db, broadcastId, "sent");
  const failCnt = await countRecipients(db, broadcastId, "failed");
  const stillPending = await countRecipients(db, broadcastId, "pending");
  // tenant-scope: the broadcast the run is working, read by id.
  const { data: fresh } = await db
    .from("broadcasts")
    .select("stats")
    .eq("id", broadcastId)
    .maybeSingle();
  const stored = fresh?.stats;
  const kept: { [key: string]: Json | undefined } =
    stored && typeof stored === "object" && !Array.isArray(stored)
      ? stored
      : {};
  const update: TablesUpdate<"broadcasts"> = {
    stats: {
      ...kept,
      total: totalCnt ?? 0,
      sent: sentCnt ?? 0,
      failed: failCnt ?? 0,
    },
  };
  if ((stillPending ?? 0) === 0 && !stream) {
    update.status = "sent";
    update.completed_at = new Date().toISOString();
  }
  await db.from("broadcasts").update(update).eq("id", broadcastId);
  return stillPending ?? 0;
}
