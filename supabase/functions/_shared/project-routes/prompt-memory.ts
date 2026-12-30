/**
 * The owner's shared memory as a Claude project reads it with a request (aios#1710): what is
 * open, what was finished, today's picture and the lasting rules, then how to keep it true. Pure.
 */
import {
  fitSharedMemory,
  type SharedMemoryItem,
} from "../carmen/shared-memory.ts";
import { groupOf } from "../carmen/shared-memory-groups.ts";
import { jerusalemTime } from "../carmen/shared-memory-time.ts";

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
    "- After every WhatsApp round, and whenever you looked for what is new there, save what you found,",
    "  also when nothing is waiting, so the fast answers and the voice call know it without asking you.",
    "  Rewrite the same item each time and open it with the hour you checked up to:",
    `  select public.claude_project_remember('${id}', 'short', 'daily.whatsapp', '<נבדק עד 16:40. who waits for an answer, from which chat, about what>');`,
    "  Another check of the day goes the same way under daily.<subject>.",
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
  /** One item as the project reads it. */
  function lineOf(item: SharedMemoryItem): string {
    return `[${groupOf(item)} · ${item.key} · ${item.source_label}, updated ${jerusalemTime(item.updated_at)}] ${item.content}`;
  }

  const lines = fitSharedMemory(items, lineOf, MAX_MEMORY_CHARS).map(lineOf);
  return { lines, left: items.length - lines.length };
}
