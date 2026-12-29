/**
 * Memory a user's Claude projects share with Carmen (aios#1710): Lilo (the PA) saves a live
 * picture, active work and lasting preferences with claude_project_remember, and Carmen answers
 * from them instead of sending the question back to the project. Read with the service role,
 * always by org and user; callers pass only the route owner's own private turns.
 */
import type { DbClient } from "../supabase-clients.ts";

/** One live item, as Carmen reads it. */
export type SharedMemoryItem = {
  scope: "short" | "medium" | "long";
  key: string;
  content: string;
  /** The route label of the project that wrote it ("לילו"). */
  source_label: string;
  updated_at: string;
};

// The database keeps many more items (carmen_shared_memory_max_items) than the prompt shows.
const MAX_PROMPT_CHARS = 6000;

/** Key prefix of work that is open: saved when it starts or waits, removed when it ends. */
export const OPEN_KEY_PREFIX = "open.";
/** Key prefix of work finished in the last 36 hours (carmen_shared_memory_finish). */
export const DONE_KEY_PREFIX = "done.";

/** What an item is to its reader: open work, finished work, or its horizon. */
export type SharedMemoryGroup = "open" | "done" | SharedMemoryItem["scope"];

// Work status comes first, so a long memory never cuts it off.
const GROUP_ORDER: Record<SharedMemoryGroup, number> = {
  open: 0,
  done: 1,
  long: 2,
  medium: 3,
  short: 4,
};

const GROUP_TITLES: Record<SharedMemoryGroup, string> = {
  open: "פתוח (לפי העדכון האחרון של מי שמטפל)",
  done: "הסתיים ביממה וחצי האחרונות",
  long: "קבוע (העדפות, אנשים, כללים)",
  medium: "בינוני (פרויקטים פעילים, החלטות, ממתין לטיפול)",
  short: "עכשווי (תמונת מצב של היום)",
};

/** Keys of lasting items about the user: rules, preferences, people, and what they asked to remember. */
const STANDING_KEY = /^(rules?|prefs?|people|said)\./;

const LOG = "[carmen-shared-memory]";

/**
 * The user's live items in this org, open work first. Never throws: a failed read is logged
 * and leaves Carmen without the memory, so the turn still runs.
 */
export async function loadSharedMemory(
  db: DbClient,
  tenantId: string,
  userId: string,
  now: Date = new Date(),
): Promise<Array<SharedMemoryItem>> {
  const { data, error } = await db
    .from("carmen_shared_memory")
    .select("scope, key, content, source_label, updated_at")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`)
    .order("updated_at", { ascending: false });
  if (error) {
    console.error(
      `${LOG} not read; the turn goes on without it:`,
      error.message,
    );
    return [];
  }
  return (data ?? [])
    .filter((row): row is SharedMemoryItem => row.scope in GROUP_ORDER)
    .sort(
      (a, b) =>
        GROUP_ORDER[groupOf(a)] - GROUP_ORDER[groupOf(b)] ||
        Number(isStandingRule(b)) - Number(isStandingRule(a)),
    );
}

/** The group an item belongs to: its key tells open and finished work apart. */
export function groupOf(
  item: Pick<SharedMemoryItem, "key" | "scope">,
): SharedMemoryGroup {
  if (item.key.startsWith(OPEN_KEY_PREFIX)) {
    return "open";
  }
  if (item.key.startsWith(DONE_KEY_PREFIX)) {
    return "done";
  }
  return item.scope;
}

/** A lasting item about the user, rather than a note such as `research.<subject>`. */
function isStandingRule(item: SharedMemoryItem): boolean {
  return item.scope === "long" && STANDING_KEY.test(item.key);
}

/**
 * The items that fit in `maxChars`, in the order given. Open work takes at most half while other
 * items still need the room, so a long list of open work never pushes out the lasting rules. An
 * item too long for what is left is skipped, so a shorter one after it still gets in.
 */
export function fitSharedMemory(
  items: ReadonlyArray<SharedMemoryItem>,
  lineOf: (item: SharedMemoryItem) => string,
  maxChars: number,
): Array<SharedMemoryItem> {
  const chosen = new Set<SharedMemoryItem>();
  let used = 0;

  /** Adds each of these items that fits while the total stays within `limit`. */
  function take(candidates: ReadonlyArray<SharedMemoryItem>, limit: number) {
    for (const item of candidates) {
      const length = lineOf(item).length + 1;
      if (!chosen.has(item) && used + length <= limit) {
        chosen.add(item);
        used += length;
      }
    }
  }

  const open = items.filter((item) => groupOf(item) === "open");
  take(open, maxChars / 2);
  take(
    items.filter((item) => groupOf(item) !== "open"),
    maxChars,
  );
  take(open, maxChars);
  return items.filter((item) => chosen.has(item));
}

/**
 * The prompt section with the items, open work first and capped in length, or "" when there are
 * none. Everything but the lasting items carries its age, so Carmen can say how fresh an answer
 * is. A question about what is open is never answered from memory alone.
 */
export function sharedMemoryPromptSection(
  items: Array<SharedMemoryItem>,
  now: Date = new Date(),
): string {
  if (items.length === 0) {
    return "";
  }

  /** One item as the prompt shows it. */
  function lineOf(item: SharedMemoryItem): string {
    const age =
      groupOf(item) === "long" ? "" : ` (${ageText(item.updated_at, now)})`;
    return `- [${item.source_label}] ${item.content}${age}`;
  }

  const fitting = fitSharedMemory(items, lineOf, MAX_PROMPT_CHARS);
  const lines = ["🧠 זיכרון משותף שהפרויקטים של המשתמש שמרו בשבילך:"];
  let shown: SharedMemoryGroup | null = null;
  for (const item of fitting) {
    const group = groupOf(item);
    if (group !== shown) {
      lines.push(`${GROUP_TITLES[group]}:`);
      shown = group;
    }
    lines.push(lineOf(item));
  }
  if (fitting.length < items.length) {
    lines.push(
      `ועוד ${items.length - fitting.length} פריטים שמורים שלא מופיעים כאן, אז הרשימה חלקית.`,
    );
  }

  lines.push(
    "כששואלים אותך, עני מהזיכרון הזה ישירות במקום להעביר לפרויקט. העבירי לפרויקט רק בקשה לפעולה, שאלה שאין לה תשובה כאן, או הודעה שהמשתמש פנה בה לפרויקט בשמו. כשהתשובה נשענת על פריט עם שעת עדכון, אמרי ממתי הוא.",
    "חריג: על שאלה מה פתוח, מה המצב או אם משהו הסתיים, הזיכרון הוא רק נקודת פתיחה. בדקי את המצב החי לפני שאת עונה (בשיחה קולית דרך ask_carmen, ובינתיים אמרי מה ידוע וממתי). אל תציגי פריט ישן כאילו נבדק עכשיו.",
  );
  return lines.join("\n");
}

/** How long ago an item was updated, in Hebrew. */
function ageText(updatedAt: string, now: Date): string {
  const minutes = Math.max(
    0,
    Math.round((now.getTime() - new Date(updatedAt).getTime()) / 60000),
  );
  if (minutes < 60) {
    return `עודכן לפני ${minutes} דק'`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `עודכן לפני ${hours} שע'`;
  }
  return `עודכן לפני ${Math.round(hours / 24)} ימים`;
}
