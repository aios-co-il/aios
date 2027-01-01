import { jerusalemDayStartIso, jerusalemYmd } from "../../calendarTimeZone.ts";
import type { DbClient } from "../../supabase-clients.ts";
import {
  loadMemoryReader,
  type MemoryAsker,
  memoryFilter,
} from "../memory-gate.ts";

/** Who hears the brief. */
export type TalksAsker = Pick<MemoryAsker, "userId" | "sharedOnly">;

const MAX_TODAY = 12;
const MAX_SUMMARY_CHARS = 300;

/**
 * Summaries of today's conversations (memory episodes since midnight in Israel) that the asker
 * may be told of. A failed read is logged and gives none.
 */
export async function todaysTalks(
  db: DbClient,
  tenantId: string,
  now: Date,
  asker: TalksAsker | null,
): Promise<Array<string>> {
  if (!asker) {
    return [];
  }
  const reader = await loadMemoryReader(db, { tenantId, ...asker });
  const { data, error } = await db
    .from("carmen_memory_episodes")
    .select("summary")
    .eq("tenant_id", tenantId)
    .or(memoryFilter(reader))
    .gte("ref_date", jerusalemDayStartIso(jerusalemYmd(now)))
    .order("ref_date", { ascending: true })
    .limit(MAX_TODAY);
  if (error) {
    console.error(
      "[carmen-org-brief] today's conversations read failed",
      error.message,
    );
    return [];
  }
  return (data ?? [])
    .map((episode) => firstLine(episode.summary))
    .filter((line): line is string => Boolean(line));
}

/** The summary's first line (the episode's one-line gist), shortened. */
function firstLine(summary: string | null): string | null {
  const line = summary?.split("\n")[0]?.trim();
  return line ? line.slice(0, MAX_SUMMARY_CHARS) : null;
}
