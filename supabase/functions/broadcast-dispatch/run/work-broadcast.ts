// One broadcast of a run: completes it when nothing is pending, respects the
// daily cap, sends what it can, and refreshes its stats.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { tenantSlugOf } from "../tenant-slug.ts";
import { isStream, type Broadcast } from "../types.ts";
import { whatsappUnsubscribeModeOf } from "../unsubscribe-mode-of.ts";
import { countRecipients, markSent, refreshStats } from "./recipient-counts.ts";
import { sendQueue } from "./send-queue.ts";

export type RunClock = {
  startedAt: number;
  nowIso: string;
  startOfDayIso: string;
};

/** What a run did with one broadcast. */
export type BroadcastSummary = {
  id: string;
  done?: boolean;
  capped?: boolean;
  error?: string;
  sentThisRun?: number;
  remainingPending?: number;
  /** The platform's nested-call limit stopped it, and with it the whole run. */
  rateLimited?: boolean;
};

/** The summary entry, or null for a stream left waiting. */
export async function workBroadcast(
  db: DbClient,
  b: Broadcast,
  clock: RunClock,
): Promise<BroadcastSummary | null> {
  const sentToday = await countRecipients(db, b.id, {
    sentSince: clock.startOfDayIso,
  });
  const remainingCap = Math.max(0, (b.daily_cap ?? 300) - (sentToday ?? 0));
  const pendingCount = await countRecipients(db, b.id, "pending");

  if ((pendingCount ?? 0) === 0) {
    if (isStream(b)) {
      return null;
    }
    await markSent(db, b.id, clock.nowIso);
    return { id: b.id, done: true };
  }
  if (remainingCap <= 0) {
    return { id: b.id, capped: true };
  }
  // Once per broadcast: every recipient's unsubscribe link names it.
  let tenantSlug: string;
  try {
    tenantSlug = await tenantSlugOf(db, b.tenant_id);
  } catch (e) {
    console.error("[broadcast-dispatch] tenant slug lookup failed", {
      broadcastId: b.id,
      error: e,
    });
    return { id: b.id, error: "tenant_slug" };
  }

  const whatsappMode =
    b.channel === "email"
      ? "link"
      : await whatsappUnsubscribeModeOf(db, b.tenant_id);
  const { sentThisRun, rateLimited } = await sendQueue(
    db,
    b,
    { tenantSlug, whatsappMode },
    clock.startedAt,
    remainingCap,
  );
  const remainingPending = await refreshStats(db, b.id, isStream(b));
  const entry = { id: b.id, sentThisRun, remainingPending };
  return rateLimited ? { ...entry, rateLimited } : entry;
}
