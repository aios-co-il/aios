/**
 * The daily picture Carmen keeps in a user's shared memory (aios#1752): the morning brief and
 * the pulse digest are saved there as they are created, so Lilo and Carmen answer "what's new
 * today" at once instead of checking everything again.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { SharedMemoryItem } from "./shared-memory.ts";

const LOG = "[carmen-daily-memory]";
/** The keys and labels of the daily-picture items. */
export const DAILY_MEMORY = {
  morningBrief: { key: "daily.morning-brief", label: "כרמן · סיכום בוקר" },
  pulse: { key: "daily.pulse", label: "כרמן · בדיקת דופק" },
} as const;

export type DailyMemoryKind = keyof typeof DAILY_MEMORY;

/** Prefix of every daily-picture key. */
export const DAILY_KEY_PREFIX = "daily.";

// The table's content check (1-1000 characters).
const MAX_CONTENT_CHARS = 1000;
// Daily items are a live picture: they expire with the short horizon (claude_project_remember).
const DAILY_TTL_MS = 36 * 60 * 60 * 1000;

/**
 * Saves one daily-picture item for a user, replacing the earlier one of the same kind. Never
 * throws: a failed write is logged, and the brief or pulse that called it has already gone out.
 */
export async function rememberDaily(
  db: DbClient,
  item: {
    tenantId: string;
    userId: string;
    kind: DailyMemoryKind;
    content: string;
  },
  now: Date = new Date(),
): Promise<boolean> {
  const content = fitContent(item.content);
  if (!content) {
    return false;
  }
  const { key, label } = DAILY_MEMORY[item.kind];
  const { error } = await db.from("carmen_shared_memory").upsert(
    {
      tenant_id: item.tenantId,
      user_id: item.userId,
      scope: "short",
      key,
      content,
      source_label: label,
      source_route_id: null,
      expires_at: new Date(now.getTime() + DAILY_TTL_MS).toISOString(),
    },
    { onConflict: "tenant_id,user_id,key" },
  );
  if (error) {
    console.error(`${LOG} ${key} not saved:`, error.message);
    return false;
  }
  return true;
}

/**
 * The text cut to the table's limit at a line boundary, with "…" when lines were dropped;
 * "" for blank text.
 */
export function fitContent(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_CONTENT_CHARS) {
    return trimmed;
  }
  const lines = trimmed.split("\n");
  const kept: Array<string> = [];
  let used = 0;
  for (const line of lines) {
    // +1 for the newline, +2 for the closing "\n…".
    if (used + line.length + 1 + 2 > MAX_CONTENT_CHARS) {
      break;
    }
    kept.push(line);
    used += line.length + 1;
  }
  if (kept.length === 0) {
    return `${trimmed.slice(0, MAX_CONTENT_CHARS - 1)}…`;
  }
  return `${kept.join("\n").trimEnd()}\n…`;
}

/** The daily-picture items among a user's live items, newest first. */
export function dailyItems(
  items: Array<SharedMemoryItem>,
): Array<SharedMemoryItem> {
  return items
    .filter((item) => item.key.startsWith(DAILY_KEY_PREFIX))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}
