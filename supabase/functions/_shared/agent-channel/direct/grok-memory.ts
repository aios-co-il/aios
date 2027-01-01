import type { DbClient } from "../../supabase-clients.ts";
import { fitSharedMemory } from "../../carmen/shared-memory-fit.ts";
import {
  loadSharedMemory,
  type SharedMemoryItem,
} from "../../carmen/shared-memory.ts";
import { groupOf } from "../../carmen/shared-memory-groups.ts";

const MAX_GROK_MEMORY_CHARS = 4000;

const HEADER = "\n\n--- Shared Team Memory (read-only snapshot) ---";
const FOOTER =
  "Use this shared memory for continuity with Lilo, Claude, Carmen and Cursor.";

/** Formats live shared memory items into a compact prompt block for Grok. */
export function formatGrokSharedMemory(
  items: Array<SharedMemoryItem>,
  now: Date = new Date(),
): string {
  if (items.length === 0) {
    return "";
  }

  /** One item as Grok reads it. */
  function lineOf(item: SharedMemoryItem): string {
    return `- [${groupOf(item, now)}][${item.source_label}] ${item.key}: ${item.content}`;
  }

  const room = MAX_GROK_MEMORY_CHARS - HEADER.length - FOOTER.length - 2;
  const lines = fitSharedMemory(items, lineOf, room, now).map(
    ({ line }) => line,
  );
  if (lines.length === 0) {
    return "";
  }
  return [HEADER, ...lines, FOOTER].join("\n");
}

/**
 * Loads the caller's live team memory for a Grok turn, scoped to tenantId and userId.
 * Never throws: read failures are logged by loadSharedMemory and return "".
 */
export async function grokSharedMemoryContext(
  sb: DbClient,
  tenantId: string,
  userId: string,
): Promise<string> {
  if (!tenantId || !userId) {
    return "";
  }
  const items = await loadSharedMemory(sb, tenantId, userId);
  return formatGrokSharedMemory(items);
}
