import type { TeamMemoryItem } from "./team-memory-schema.ts";

/** The longest tool answer an MCP client receives. */
export const MAX_ANSWER_CHARS = 60_000;

// Room for the answer's own fields around the items.
const ENVELOPE_CHARS = 500;

/**
 * Whole items that fit one answer, group by group: the first group gets the room first, and an
 * item that doesn't fit is left out and counted, so the answer stays valid JSON.
 */
export function fitAnswer(
  groups: ReadonlyArray<ReadonlyArray<TeamMemoryItem>>,
): { groups: Array<Array<TeamMemoryItem>>; omitted: number } {
  let left = MAX_ANSWER_CHARS - ENVELOPE_CHARS;
  let omitted = 0;
  const fitted = groups.map((group) =>
    group.filter((item) => {
      const length = JSON.stringify(item).length + 1;
      if (length > left) {
        omitted += 1;
        return false;
      }
      left -= length;
      return true;
    }),
  );
  return { groups: fitted, omitted };
}
