/**
 * The owner's shared memory as a Claude project reads it with a request (aios#1710): what is
 * open, what was finished, today's picture and the lasting rules, then how to keep it true. Pure.
 */
import { groupOf, type SharedMemoryItem } from "../carmen/shared-memory.ts";

// The project keeps every message in its session, so the memory it gets each time stays short.
const MAX_MEMORY_CHARS = 4000;

/** The memory and its rules; the rules come even when nothing is saved yet. */
export function sharedMemorySection(
  items: ReadonlyArray<SharedMemoryItem>,
  projectId: string | null,
): Array<string> {
  const id = projectId ?? "<your project id>";
  const { lines, left } = memoryLines(items);

  return [
    "",
    "--- Shared memory: every agent and the voice call read and write this same list ---",
    ...(lines.length > 0 ? lines : ["(nothing saved yet)"]),
    ...(left > 0
      ? [`${left} more: select public.claude_project_memory('${id}');`]
      : []),
    "Rules for this memory:",
    "- Asked what is open, what is new, for a status or whether something is done: check the live",
    "  source now (the PR, the thread, the WhatsApp chat, the table) for each item you name. The",
    "  memory only tells you where to look. Say when you checked, and mark what you could not check.",
    "- When you start something, or leave it waiting for someone, save it:",
    `  select public.claude_project_remember('${id}', 'medium', 'open.<subject>', '<what, who has it, what it waits for, link>');`,
    "- The moment it is finished, or you find it already finished, close it for everyone:",
    `  select public.claude_project_finish('${id}', '<subject>', '<outcome, link>');`,
  ];
}

/** The items that fit, one per line, and how many were left out. */
function memoryLines(items: ReadonlyArray<SharedMemoryItem>): {
  lines: Array<string>;
  left: number;
} {
  const lines: Array<string> = [];
  let used = 0;
  for (const item of items) {
    const line = `[${groupOf(item)} · ${item.key} · ${item.source_label}, updated ${jerusalemTime(item.updated_at)}] ${item.content}`;
    // An item too long for what is left is skipped, so a shorter one after it still gets in.
    if (used + line.length > MAX_MEMORY_CHARS) {
      continue;
    }
    lines.push(line);
    used += line.length;
  }
  return { lines, left: items.length - lines.length };
}

/** "10.12 08:00" in Israel time. */
export function jerusalemTime(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));

  /** The formatted value of one date part. */
  function part(type: string): string {
    return parts.find((entry) => entry.type === type)?.value ?? "";
  }

  return `${part("day")}.${part("month")} ${part("hour")}:${part("minute")}`;
}
