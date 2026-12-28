// One WhatsApp line sends one message at a time, with a random gap between two
// (reserve_line_send_slot), whoever asks for the send.
import type { DbClient } from "../supabase-clients.ts";

export type LineGap = { minSeconds: number; maxSeconds: number };

/** 5 to 20 seconds between arrivals; the extra second covers a slower gateway answer. */
export const LIST_SEND_GAP: LineGap = { minSeconds: 6, maxSeconds: 20 };

export type Sleep = (ms: number) => Promise<unknown>;

const sleepMs: Sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Waits for the line's next send. False, with nothing reserved, when the line is
 * busy for longer than `maxWaitMs`.
 */
export async function waitForLineSlot(
  db: Pick<DbClient, "rpc">,
  integrationId: string,
  gap: LineGap,
  maxWaitMs: number,
  sleep: Sleep = sleepMs,
): Promise<boolean> {
  const { data: waitMs, error } = await db.rpc("reserve_line_send_slot", {
    p_integration_id: integrationId,
    p_min_gap_seconds: gap.minSeconds,
    p_max_gap_seconds: gap.maxSeconds,
    p_max_wait_ms: Math.max(0, Math.floor(maxWaitMs)),
  });
  if (error) {
    throw error;
  }
  if (typeof waitMs !== "number") {
    return false;
  }
  if (waitMs > 0) {
    await sleep(waitMs);
  }
  return true;
}
