import type { DbClient } from "../_shared/supabase-clients.ts";
import { briefItem } from "../_shared/carmen/shared-memory-fit.ts";
import { groupOf } from "../_shared/carmen/shared-memory-groups.ts";
import { fitAnswer } from "./team-memory-fit.ts";
import type {
  TeamBriefResult,
  TeamMemoryContext,
  TeamMemoryItem,
} from "./team-memory-schema.ts";
import { rpcReadTeamMemory } from "./team-memory-store.ts";

/** The brief's group of an item: today's checks are part of the short items. */
function briefGroupOf(item: TeamMemoryItem, now: Date) {
  const group = groupOf(item, now);
  return group === "daily" ? "short" : group;
}

/**
 * Builds the owner's first-turn brief: the last release, open and finished work, then the rest by horizon.
 * Work nobody updated for days and background notes are cut; team_memory_read by key gives the whole item.
 */
export async function buildTeamBrief(
  db: DbClient,
  ctx: TeamMemoryContext,
  now: Date = new Date(),
): Promise<TeamBriefResult> {
  const items = await rpcReadTeamMemory(db, ctx, {});
  // In the order they get room when the memory is longer than one answer.
  const { groups, omitted } = fitAnswer(
    (
      ["release", "open", "long", "done", "short", "medium", "stale"] as const
    ).map((group) =>
      items
        .filter((item) => briefGroupOf(item, now) === group)
        .map((item) => briefItem(item, now)),
    ),
  );
  const [
    latestRelease,
    open,
    standingRules,
    recentlyDone,
    short,
    medium,
    staleOpen,
  ] = groups;
  return {
    latest_release: latestRelease,
    open,
    stale_open: staleOpen,
    recently_done: recentlyDone,
    standing_rules: standingRules,
    medium,
    short,
    count: items.length,
    omitted,
    generated_at: now.toISOString(),
  };
}
