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

// The migration caps a user at 60 items of up to 1000 characters; the prompt keeps less.
const MAX_ITEMS = 60;
const MAX_PROMPT_CHARS = 6000;

const SCOPE_ORDER: Record<SharedMemoryItem["scope"], number> = {
  long: 0,
  medium: 1,
  short: 2,
};

const SCOPE_TITLES: Record<SharedMemoryItem["scope"], string> = {
  long: "קבוע (העדפות, אנשים, כללים)",
  medium: "בינוני (פרויקטים פעילים, החלטות, ממתין לטיפול)",
  short: "עכשווי (תמונת מצב של היום)",
};

const LOG = "[carmen-shared-memory]";

/**
 * The user's live items in this org, lasting ones first. Never throws: a failed read is logged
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
    .order("updated_at", { ascending: false })
    .limit(MAX_ITEMS);
  if (error) {
    console.error(
      `${LOG} not read; the turn goes on without it:`,
      error.message,
    );
    return [];
  }
  return (data ?? [])
    .filter((row): row is SharedMemoryItem => row.scope in SCOPE_ORDER)
    .sort((a, b) => SCOPE_ORDER[a.scope] - SCOPE_ORDER[b.scope]);
}

/**
 * The prompt section with the items, grouped by horizon and capped in length, or "" when there
 * are none. Short items carry their age, so Carmen can say how fresh an answer is.
 */
export function sharedMemoryPromptSection(
  items: Array<SharedMemoryItem>,
  now: Date = new Date(),
): string {
  if (items.length === 0) {
    return "";
  }

  const lines = ["🧠 זיכרון משותף שהפרויקטים של המשתמש שמרו בשבילך:"];
  let used = lines[0].length;
  let scope: SharedMemoryItem["scope"] | null = null;
  for (const item of items) {
    const heading = item.scope === scope ? "" : `${SCOPE_TITLES[item.scope]}:`;
    const age =
      item.scope === "short" ? ` (${ageText(item.updated_at, now)})` : "";
    const line = `- [${item.source_label}] ${item.content}${age}`;
    if (used + heading.length + line.length > MAX_PROMPT_CHARS) {
      break;
    }
    if (heading) {
      lines.push(heading);
      scope = item.scope;
    }
    lines.push(line);
    used += heading.length + line.length;
  }

  lines.push(
    "כששואלים אותך, עני מהזיכרון הזה ישירות במקום להעביר לפרויקט. העבירי לפרויקט רק בקשה לפעולה, שאלה שאין לה תשובה כאן, או הודעה שהמשתמש פנה בה לפרויקט בשמו. כשהתשובה נשענת על פריט עכשווי, אמרי ממתי הוא.",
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
  return `עודכן לפני ${Math.round(minutes / 60)} שע'`;
}
