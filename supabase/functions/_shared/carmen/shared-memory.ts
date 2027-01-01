/**
 * Memory a user's Claude projects share with Carmen (aios#1710): Lilo (the PA) saves a live
 * picture, active work and lasting preferences with claude_project_remember, and Carmen answers
 * from them instead of sending the question back to the project. Read with the service role,
 * always by org and user; callers pass only the route owner's own private turns.
 */
import type { DbClient } from "../supabase-clients.ts";
import {
  GROUP_ORDER,
  GROUP_TITLES,
  groupOf,
  type SharedMemoryGroup,
  type SharedMemoryItem,
} from "./shared-memory-groups.ts";
import { fitSharedMemory, isStandingRule } from "./shared-memory-fit.ts";
import { ageText, isFresh, jerusalemTime } from "./shared-memory-time.ts";

export type { SharedMemoryItem };

// The database keeps many more items (carmen_shared_memory_max_items) than the prompt shows.
const MAX_PROMPT_CHARS = 8000;

const LOG = "[carmen-shared-memory]";

/**
 * The user's live items in this org, in the order of GROUP_ORDER. Never throws: a failed read is logged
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
        GROUP_ORDER[groupOf(a, now)] - GROUP_ORDER[groupOf(b, now)] ||
        Number(isStandingRule(b)) - Number(isStandingRule(a)),
    );
}

/**
 * The prompt section with the items, the last release first and capped in length, or "" when there are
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
    const group = groupOf(item, now);
    const clock =
      group === "daily" ? `, ב-${jerusalemTime(item.updated_at)}` : "";
    const age =
      group === "long" || group === "stale"
        ? ""
        : ` (${ageText(item.updated_at, now)}${clock})`;
    return `- [${item.source_label}] ${item.content}${age}`;
  }

  const fitting = fitSharedMemory(items, lineOf, MAX_PROMPT_CHARS, now);
  const lines = ["🧠 זיכרון משותף שהפרויקטים של המשתמש שמרו בשבילך:"];
  let shown: SharedMemoryGroup | null = null;
  for (const { item, line } of fitting) {
    const group = groupOf(item, now);
    if (group !== shown) {
      lines.push(`${GROUP_TITLES[group]}:`);
      shown = group;
    }
    lines.push(line);
  }
  if (fitting.length < items.length) {
    lines.push(
      `ועוד ${items.length - fitting.length} פריטים שמורים שלא מופיעים כאן, אז הרשימה חלקית.`,
    );
  }

  lines.push(
    "כששואלים אותך, עני מהזיכרון הזה ישירות במקום להעביר לפרויקט. העבירי לפרויקט רק בקשה לפעולה, שאלה שאין לה תשובה כאן, או הודעה שהמשתמש פנה בה לפרויקט בשמו. קריאה בשם שלך היא פנייה אלייך, גם אם יש פרויקט באותו שם. כשהתשובה נשענת על פריט עם שעת עדכון, אמרי ממתי הוא.",
    ...(fitting.some(({ item }) => groupOf(item, now) === "release")
      ? [
          "כששואלים מה חדש בשחרור, במערכת או באפליקציה, עני מיד מפריט השחרור האחרון, בלי לבדוק ובלי להעביר.",
        ]
      : []),
    "חריג: על שאלה מה פתוח, מה המצב או אם משהו הסתיים, הזיכרון הוא רק נקודת פתיחה. בדקי את המצב החי לפני שאת עונה (בשיחה קולית דרך ask_carmen, ובינתיים אמרי מה ידוע וממתי). אל תציגי פריט ישן כאילו נבדק עכשיו.",
    ...(fitting.some(({ item }) => groupOf(item, now) === "stale")
      ? [
          "פריט שלא עודכן כמה ימים אולי כבר נסגר. אל תציגי אותו כפתוח לפני שבדקת. אם בדקת והוא באמת פתוח, אמרי ממתי הוא תקוע.",
        ]
      : []),
    ...(fitting.some(
      ({ item }) =>
        groupOf(item, now) === "daily" && isFresh(item.updated_at, now),
    )
      ? [
          "עדכון אחרון שעודכן בשעתיים האחרונות הוא בדיקה טרייה: כששואלים מה חדש בוואטסאפ, אם מישהו חיפש את המשתמש או מה עלה בסבב, ויש כאן עדכון טרי על זה, עני ממנו מיד, אמרי עד איזו שעה נבדק והציעי לבדוק שוב. צאי לבדיקה חדשה רק כשאין כאן עדכון טרי על מה ששאלו, או כשביקשו במפורש לבדוק שוב.",
        ]
      : []),
  );
  return lines.join("\n");
}
