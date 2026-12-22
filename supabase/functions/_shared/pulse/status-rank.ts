import type { PulseStatus } from "./sync-tables.ts";

/** The more severe of two pulse statuses. */
export function worstPulseStatus(a: PulseStatus, b: PulseStatus): PulseStatus {
  const rank: Record<PulseStatus, number> = {
    critical: 0,
    warning: 1,
    no_data: 2,
    healthy: 3,
    inactive: 4,
  };
  return rank[a] <= rank[b] ? a : b;
}
