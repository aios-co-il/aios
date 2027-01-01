/**
 * The owner's shared memory as a Claude project reads it with a request (aios#1710): what is
 * open, what was finished, today's picture and the lasting rules, then how to keep it true. Pure.
 */
import { fitSharedMemory } from "../carmen/shared-memory-fit.ts";
import {
  groupOf,
  type SharedMemoryItem,
} from "../carmen/shared-memory-groups.ts";
import { jerusalemTime } from "../carmen/shared-memory-time.ts";

// The project keeps every message in its session, so the memory it gets each time stays short.
const MAX_MEMORY_CHARS = 4000;
// How many items nobody updated for days one WhatsApp round looks up.
const STALE_PER_ROUND = 3;

/** The memory and its rules; the rules come even when nothing is saved yet. */
export function sharedMemorySection(
  items: ReadonlyArray<SharedMemoryItem>,
  projectId: string | null,
  now: Date = new Date(),
): Array<string> {
  const id = projectId ?? "<your project id>";
  const stale = items.filter((item) => groupOf(item, now) === "stale");
  const { lines, left } = memoryLines(
    items.filter((item) => !stale.includes(item)),
    now,
  );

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
    "- After every WhatsApp round, and whenever you looked for what is new there, save what you found,",
    "  also when nothing is waiting, so the fast answers and the voice call know it without asking you.",
    "  Rewrite the same item each time and open it with the hour you checked up to:",
    `  select public.claude_project_remember('${id}', 'short', 'daily.whatsapp', '<נבדק עד 16:40. who waits for an answer, from which chat, about what>');`,
    "  Another check of the day goes the same way under daily.<subject>.",
    "- When you start something, or leave it waiting for someone, save it:",
    `  select public.claude_project_remember('${id}', 'medium', 'open.<subject>', '<what, who has it, what it waits for, link>');`,
    "- The moment it is finished, or you find it already finished, close it for everyone:",
    `  select public.claude_project_finish('${id}', '<subject>', '<outcome, link>');`,
    ...(stale.length > 0 ? staleRule(stale) : []),
  ];
}

/** What to do with open work nobody updated for days, naming the oldest items. */
function staleRule(stale: ReadonlyArray<SharedMemoryItem>): Array<string> {
  const oldest = stale
    .toSorted((a, b) => a.updated_at.localeCompare(b.updated_at))
    .slice(0, STALE_PER_ROUND)
    .map((item) => item.key);
  return [
    `- ${stale.length} open items were not updated for days, so they may be finished and never closed.`,
    `  The oldest: ${oldest.join(", ")}. In your next WhatsApp round look these up in their live source:`,
    "  close what is finished, and save again what is really open, with the date it got stuck and what",
    "  it waits for.",
  ];
}

/** The items that fit, one per line, and how many were left out. */
function memoryLines(
  items: ReadonlyArray<SharedMemoryItem>,
  now: Date,
): {
  lines: Array<string>;
  left: number;
} {
  /** One item as the project reads it. */
  function lineOf(item: SharedMemoryItem): string {
    return `[${groupOf(item, now)} · ${item.key} · ${item.source_label}, updated ${jerusalemTime(item.updated_at)}] ${item.content}`;
  }

  const lines = fitSharedMemory(items, lineOf, MAX_MEMORY_CHARS, now).map(
    ({ line }) => line,
  );
  return { lines, left: items.length - lines.length };
}
