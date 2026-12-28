// The wait between two sends: WhatsApp uses the broadcast's anti-ban gap,
// email needs only a light one.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { waitForLineSlot } from "../../_shared/wa-gateway/line-slot.ts";
import type { Broadcast } from "../types.ts";

/** The WhatsApp line the broadcast names, whose sends are paced together. */
export function lineOf(b: Broadcast): string | null {
  return b.channel === "email" ? null : b.integration_id;
}

/** Waits for the line's turn; false when that is past the time left. */
export function waitForLine(
  db: DbClient,
  b: Broadcast,
  line: string,
  timeLeftMs: number,
): Promise<boolean> {
  const gap = {
    minSeconds: b.throttle_min_seconds,
    maxSeconds: b.throttle_max_seconds,
  };
  return waitForLineSlot(db, line, gap, timeLeftMs);
}

/** A gap between `minS` and `maxS` seconds, varied by `seed` without Math.random. */
export function jitter(minS: number, maxS: number, seed: number): number {
  const lo = Math.max(1, minS || 1);
  const hi = Math.max(lo, maxS || lo);
  const frac = ((seed * 2654435761) % 1000) / 1000;
  return Math.round((lo + frac * (hi - lo)) * 1000);
}

/** Waits the gap before the next send, for an email or a broadcast with no line set. */
export async function paceNextSend(
  b: Broadcast,
  idx: number,
  startedAt: number,
) {
  const gapMs =
    b.channel === "email"
      ? 600 + (idx % 3) * 200
      : jitter(
          b.throttle_min_seconds,
          b.throttle_max_seconds,
          idx + Math.floor(startedAt / 1000),
        );
  await new Promise((r) => setTimeout(r, gapMs));
}
