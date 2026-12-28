import type { Json, TablesInsert } from "../../_shared/database.types.ts";
import { DEFAULT_TASK_TIMEZONE } from "../../_shared/agent-task-schedule.ts";

const TITLE_PREFIX_RE =
  /^(תזכורת\s+יומית|daily\s+reminder|בדיקה\s+יומית)\s*[:：-]?\s*/i;

/** One recurring schedule: who asked, which agent runs it, when, and where it is delivered. */
export type RecurringSlot = {
  agentId: string;
  createdBy: string | null;
  cronExpression: string;
  timezone: string;
  result: Json | null;
  title: string;
};

/** The agent_tasks fields the key hashes; both new and stored rows fit. */
export type SlotFields = Pick<
  TablesInsert<"agent_tasks">,
  | "schedule_type"
  | "cron_expression"
  | "created_by"
  | "timezone"
  | "result"
  | "title"
> & { agent_id: string };

/** The slot an agent_tasks row holds, or null when it is not a cron schedule. */
export function recurringSlotFor(task: SlotFields): RecurringSlot | null {
  const cronExpression = task.cron_expression?.trim();
  if (task.schedule_type !== "recurring" || !cronExpression) {
    return null;
  }
  return {
    agentId: task.agent_id,
    createdBy: task.created_by ?? null,
    cronExpression,
    timezone: task.timezone ?? DEFAULT_TASK_TIMEZONE,
    result: task.result ?? null,
    title: task.title,
  };
}

/** Comparable form of agent_tasks.title when deduping recurring schedules. */
export function normalizeAgentTaskTitle(title: string): string {
  return title
    .normalize("NFKC")
    .toLowerCase()
    .replace(TITLE_PREFIX_RE, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The WhatsApp chat a reminder is delivered to (private or group), or "" when none is stored. The
 * same phone's chat with their own Claude is on another line than Carmen's, so it is told apart.
 */
export function deliveryDestination(result: Json | null): string {
  if (!isRecord(result) || !isRecord(result.notify)) {
    return "";
  }
  const chatId = result.notify.chat_id;
  if (typeof chatId !== "string") {
    return "";
  }
  return result.notify.surface === "own_claude"
    ? `own_claude:${chatId.trim()}`
    : chatId.trim();
}

/**
 * agent_tasks.recurring_dedupe_key: sha256 over the slot. The tenant is the
 * unique index's first column, so it is not hashed.
 */
export async function recurringDedupeKey(slot: RecurringSlot): Promise<string> {
  const material = JSON.stringify([
    slot.agentId,
    slot.createdBy ?? "",
    slot.cronExpression.trim(),
    slot.timezone,
    deliveryDestination(slot.result),
    normalizeAgentTaskTitle(slot.title),
  ]);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(material),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** The key a row's own fields hash to, ignoring any stored recurring_dedupe_key. */
export async function rowDedupeKey(row: SlotFields): Promise<string | null> {
  const slot = recurringSlotFor(row);
  return slot ? await recurringDedupeKey(slot) : null;
}

function isRecord(value: unknown): value is Record<string, Json | undefined> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
