import { formatDistanceToNow } from "date-fns";
import { he } from "date-fns/locale";
import type { CategoryTable } from "./types";

/**
 * The OLDEST sync among the syncable tables, which reflects the staleness of
 * the category as a whole: a single freshly-synced table shouldn't make
 * everything look fresh. Also counts the tables never synced.
 */
export function oldestSync(syncableTables: Array<CategoryTable>): {
  oldestSyncAt: Date | null;
  neverSyncedCount: number;
} {
  let oldest: Date | null = null;
  let never = 0;
  for (const t of syncableTables) {
    const ts = t.integration_settings?.last_sync_at;
    if (!ts) {
      never++;
      continue;
    }
    const d = new Date(ts);
    if (!oldest || d < oldest) {
      oldest = d;
    }
  }
  return { oldestSyncAt: oldest, neverSyncedCount: never };
}

/** The last-sync text and its color class. */
export function lastSyncLabel(
  syncableCount: number,
  neverSyncedCount: number,
  oldestSyncAt: Date | null,
): { label: string; tone: string } {
  if (syncableCount === 0) {
    return { label: "אין דוחות לסנכרון", tone: "text-muted-foreground" };
  }
  if (neverSyncedCount > 0) {
    return {
      label: `${neverSyncedCount} דוחות לא סונכרנו מעולם`,
      tone: "text-destructive",
    };
  }
  if (oldestSyncAt) {
    return {
      label: `הישן ביותר: לפני ${formatDistanceToNow(oldestSyncAt, { locale: he })}`,
      tone: "text-muted-foreground",
    };
  }
  return { label: "לא סונכרן עדיין", tone: "text-muted-foreground" };
}
