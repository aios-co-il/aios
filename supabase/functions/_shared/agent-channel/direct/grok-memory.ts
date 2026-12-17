import type { DbClient } from "../../supabase-clients.ts";
import {
  loadSharedMemory,
  type SharedMemoryItem,
} from "../../carmen/shared-memory.ts";

const MAX_GROK_MEMORY_CHARS = 4000;

const HEADER = "\n\n--- Shared Team Memory (read-only snapshot) ---";
const FOOTER =
  "Use this shared memory for continuity with Lilo, Claude, Carmen and Cursor.";

/** Formats live shared memory items into a compact prompt block for Grok. */
export function formatGrokSharedMemory(items: Array<SharedMemoryItem>): string {
  if (items.length === 0) {
    return "";
  }

  const lines: Array<string> = [HEADER];
  let used = HEADER.length + FOOTER.length + 2;

  for (const item of items) {
    const line = `- [${item.scope}][${item.source_label}] ${item.key}: ${item.content}`;
    if (used + line.length + 1 > MAX_GROK_MEMORY_CHARS) {
      break;
    }
    lines.push(line);
    used += line.length + 1;
  }

  if (lines.length === 1) {
    return "";
  }
  lines.push(FOOTER);
  return lines.join("\n");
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
