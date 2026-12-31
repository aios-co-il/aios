// Sends a broadcast's pending recipients one at a time, oldest first, until
// the cap, the run's time or the platform's nested calls are used up.
import { isOptedOut } from "../../_shared/broadcast/audience/reachability.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { sendOne } from "../send/send-one.ts";
import type {
  Broadcast,
  Recipient,
  SendOutcome,
  UnsubscribeOffer,
} from "../types.ts";
import { lineOf, paceNextSend, waitForLine } from "./pacing.ts";

export const MAX_RUN_MS = 90_000; // stay well under the edge function execution limit

/** How many a run sent, and whether the platform's call limit stopped it. */
export type QueueResult = { sentThisRun: number; rateLimited: boolean };

/** Sends until nobody is left, the cap, the time or the call limit is reached. */
export async function sendQueue(
  db: DbClient,
  b: Broadcast,
  offer: UnsubscribeOffer,
  startedAt: number,
  cap: number,
): Promise<QueueResult> {
  const line = lineOf(b);
  let sentThisRun = 0;
  let idx = 0;
  while (Date.now() - startedAt < MAX_RUN_MS && sentThisRun < cap) {
    // A line's gap is kept across runs, so it comes before the claim.
    const timeLeft = MAX_RUN_MS - (Date.now() - startedAt);
    if (line && !(await waitForLine(db, b, line, timeLeft))) {
      break;
    }
    const r = await claimRecipient(db, b.id);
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

    const result = await sendOne(db, b, r, offer);
    if (result.rateLimited) {
      console.warn("[broadcast-dispatch] nested-call limit reached:", b.id);
      await releaseClaim(db, r);
      return { sentThisRun, rateLimited: true };
    }
    await recordOutcome(db, r, result);
    if (result.ok) {
      sentThisRun++;
    } else if (result.lineDown && b.line_daily_cap !== null) {
      await pauseForLine(db, b);
      break;
    }

    idx++;
    // Pace the next send (skip the wait after the last allowed one).
    if (!line && sentThisRun < cap && Date.now() - startedAt < MAX_RUN_MS) {
      await paceNextSend(b, idx, startedAt);
    }
  }
  return { sentThisRun, rateLimited: false };
}

/** The next recipient, taken by this run only (claim_broadcast_recipient). */
async function claimRecipient(
  db: DbClient,
  broadcastId: string,
): Promise<Recipient | null> {
  const { data, error } = await db.rpc("claim_broadcast_recipient", {
    p_broadcast_id: broadcastId,
  });
  if (error) {
    throw error;
  }
  return data?.[0] ?? null;
}

/**
 * Gives back a claim whose message never left, for the next run to send. Only
 * the claim as this run took it: one closed or changed meanwhile stays closed.
 */
async function releaseClaim(db: DbClient, r: Recipient) {
  const { error } = await db
    .from("broadcast_recipients")
    .update({ attempts: 0 })
    .eq("id", r.id)
    .eq("tenant_id", r.tenant_id)
    .eq("status", "pending")
    .eq("attempts", 1);
  if (error) {
    // The claim stays and closes as unknown: missed, but never sent twice.
    console.error("[broadcast-dispatch] claim not released:", r.id, error);
  }
}

/** Saves the send's result on its recipient. */
async function recordOutcome(db: DbClient, r: Recipient, result: SendOutcome) {
  const { error } = await db
    .from("broadcast_recipients")
    .update(
      result.ok
        ? {
            status: "sent",
            sent_at: new Date().toISOString(),
            provider_message_id: result.messageId || null,
          }
        : { status: "failed", error: result.error || "send_failed" },
    )
    .eq("id", r.id);
  if (error) {
    // The claim stays, so the person is not messaged again.
    console.error("[broadcast-dispatch] outcome not saved:", r.id, error);
  }
}

/**
 * Stops a list send whose line is disconnected: each further message would only
 * pile up in the gateway's queue and look sent.
 */
async function pauseForLine(db: DbClient, b: Broadcast) {
  const { error } = await db
    .from("broadcasts")
    .update({ status: "paused", last_error: "line_disconnected" })
    .eq("id", b.id)
    .eq("tenant_id", b.tenant_id)
    .eq("status", "sending");
  if (error) {
    throw error;
  }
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
