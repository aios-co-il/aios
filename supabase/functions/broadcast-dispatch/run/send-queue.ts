// Sends a broadcast's pending recipients one at a time, oldest first, until
// the cap or the run's time is used up.
import { isOptedOut } from "../../_shared/broadcast/audience/reachability.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { sendOne } from "../send/send-one.ts";
import type { Broadcast, Recipient } from "../types.ts";
import { paceNextSend } from "./pacing.ts";

export const MAX_RUN_MS = 90_000; // stay well under the edge function execution limit

/** How many were sent in this run. */
export async function sendQueue(
  db: DbClient,
  b: Broadcast,
  tenantSlug: string,
  startedAt: number,
  cap: number,
): Promise<number> {
  let remainingCap = cap;
  let sentThisRun = 0;
  let idx = 0;
  while (Date.now() - startedAt < MAX_RUN_MS && remainingCap > 0) {
    // tenant-scope: recipients of the broadcast the run is working.
    const { data: batch } = await db
      .from("broadcast_recipients")
      .select("*")
      .eq("broadcast_id", b.id)
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(1);
    const r = (batch || [])[0];
    if (!r) {
      break;
    }
    if (await blockedNow(db, b, r)) {
      await db
        .from("broadcast_recipients")
        .update({ status: "opted_out" })
        .eq("id", r.id);
      continue;
    }

    const result = await sendOne(db, b, r, tenantSlug);
    if (result.ok) {
      await db
        .from("broadcast_recipients")
        .update({
          status: "sent",
          sent_at: new Date().toISOString(),
          provider_message_id: result.messageId || null,
          attempts: (r.attempts || 0) + 1,
        })
        .eq("id", r.id);
      sentThisRun++;
      remainingCap--;
    } else {
      await db
        .from("broadcast_recipients")
        .update({
          status: "failed",
          error: result.error || "send_failed",
          attempts: (r.attempts || 0) + 1,
        })
        .eq("id", r.id);
    }

    idx++;
    // Pace the next send (skip the wait after the last allowed one).
    if (remainingCap > 0 && Date.now() - startedAt < MAX_RUN_MS) {
      await paceNextSend(b, idx, startedAt);
    }
  }
  return sentThisRun;
}

/**
 * Re-checks the blacklist at send time: an address blocked after the
 * broadcast was queued must not get it. Groups are never blocked.
 */
async function blockedNow(
  db: DbClient,
  b: Broadcast,
  r: Recipient,
): Promise<boolean> {
  return (
    r.entity_type !== "wa_group" &&
    (await isOptedOut(
      db,
      b.tenant_id,
      b.channel === "email" ? "email" : "whatsapp",
      {
        phone: r.phone,
        email: r.email,
      },
    ))
  );
}
