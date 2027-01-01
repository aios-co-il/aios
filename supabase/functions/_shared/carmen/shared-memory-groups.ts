/** The items of the shared memory (shared-memory.ts) and the groups they are read in. Pure. */

import { isStale } from "./shared-memory-time.ts";

/** One live item, as Carmen reads it. */
export type SharedMemoryItem = {
  scope: "short" | "medium" | "long";
  key: string;
  content: string;
  /** The route label of the project that wrote it ("לילו"). */
  source_label: string;
  updated_at: string;
};

/** Key prefix of work that is open: saved when it starts or waits, removed when it ends. */
export const OPEN_KEY_PREFIX = "open.";
/** Key prefix of work finished in the last 36 hours (carmen_shared_memory_finish). */
export const DONE_KEY_PREFIX = "done.";

/** Key prefix of the day's checks (daily.whatsapp, daily.pulse): short items with their hour. */
const DAILY_KEY_PREFIX = "daily.";

/** What is new in the last Production release; DevOps rewrites it after each one. */
export const RELEASE_KEY = "release.latest";

/**
 * What an item is to its reader: the last release, today's checks, open or finished work, or its
 * horizon. `stale` is open work nobody updated for days, so it may be finished and never closed.
 */
export type SharedMemoryGroup =
  "release" | "daily" | "open" | "done" | "stale" | SharedMemoryItem["scope"];

// The release, today's checks and work status come first, so a long memory never cuts them off.
export const GROUP_ORDER: Record<SharedMemoryGroup, number> = {
  release: 0,
  daily: 1,
  open: 2,
  done: 3,
  long: 4,
  medium: 5,
  short: 6,
  stale: 7,
};

export const GROUP_TITLES: Record<SharedMemoryGroup, string> = {
  release: "השחרור האחרון (מה חדש במערכת ובאפליקציה)",
  daily: "העדכונים האחרונים (סבבי וואטסאפ, בדיקת דופק, סיכום בוקר)",
  open: "פתוח (לפי העדכון האחרון של מי שמטפל)",
  done: "הסתיים ביממה וחצי האחרונות",
  long: "קבוע (העדפות, אנשים, כללים)",
  medium: "בינוני (פרויקטים פעילים, החלטות, ממתין לטיפול)",
  short: "עכשווי (תמונת מצב של היום)",
  stale: "נרשם כפתוח ולא עודכן כמה ימים, אולי כבר נסגר (לבדוק לפני שמזכירים)",
};

/** The group an item belongs to: its key tells the release, checks, open and finished work apart. */
export function groupOf(
  item: Pick<SharedMemoryItem, "key" | "scope" | "updated_at">,
  now: Date,
): SharedMemoryGroup {
  if (item.key === RELEASE_KEY) {
    return "release";
  }
  if (item.scope === "short" && item.key.startsWith(DAILY_KEY_PREFIX)) {
    return "daily";
  }
  if (item.key.startsWith(OPEN_KEY_PREFIX)) {
    return isStale(item.updated_at, now) ? "stale" : "open";
  }
  if (item.key.startsWith(DONE_KEY_PREFIX)) {
    return "done";
  }
  return item.scope;
}
