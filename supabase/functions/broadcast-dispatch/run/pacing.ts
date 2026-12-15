// The wait between two sends: WhatsApp uses the broadcast's anti-ban gap,
// email needs only a light one.
import type { Broadcast } from "../types.ts";

/** A gap between `minS` and `maxS` seconds, varied by `seed` without Math.random. */
export function jitter(minS: number, maxS: number, seed: number): number {
  const lo = Math.max(1, minS || 1);
  const hi = Math.max(lo, maxS || lo);
  const frac = ((seed * 2654435761) % 1000) / 1000;
  return Math.round((lo + frac * (hi - lo)) * 1000);
}

/** Waits the gap before the next send. */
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
