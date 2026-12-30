import { serviceClient, type DbClient } from "../_shared/supabase-clients.ts";
import { groupOf } from "../_shared/carmen/shared-memory-groups.ts";
import { fitAnswer } from "./team-memory-fit.ts";
import {
  parseOptionalScope,
  parseOptionalString,
  parseRequiredContent,
  parseRequiredKey,
  parseRequiredScope,
  resolveSourceTag,
  type TeamBriefResult,
  type TeamMemoryContext,
  type TeamMemoryFinishResult,
  type TeamMemoryReadResult,
  type TeamMemoryWriteResult,
} from "./team-memory-schema.ts";
import {
  rpcFinishTeamMemory,
  rpcReadTeamMemory,
  rpcWriteTeamMemory,
} from "./team-memory-store.ts";

export {
  resolveSourceTag,
  type TeamMemoryContext,
} from "./team-memory-schema.ts";
export { TEAM_MEMORY_TOOLS } from "./team-memory-tools.ts";

/** Returns true when `name` is handled locally by the team memory module. */
export function isTeamMemoryTool(name: string): boolean {
  return (
    name === "team_memory_read" ||
    name === "team_memory_write" ||
    name === "team_memory_finish" ||
    name === "team_brief"
  );
}

/** The tool's result as the text an MCP client receives, using the service client. */
export async function teamMemoryText(
  ctx: TeamMemoryContext,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const result = await executeTeamMemoryTool(serviceClient(), ctx, name, args);
  return JSON.stringify(result);
}

/** Dispatches one of the team memory MCP tools using the trusted caller context. */
export async function executeTeamMemoryTool(
  db: DbClient,
  ctx: TeamMemoryContext,
  name: string,
  args: Record<string, unknown>,
  now: Date = new Date(),
): Promise<
  | TeamMemoryReadResult
  | TeamMemoryWriteResult
  | TeamMemoryFinishResult
  | TeamBriefResult
> {
  if (name === "team_memory_read") {
    return await readTeamMemory(db, ctx, args);
  }
  if (name === "team_memory_write") {
    return await writeTeamMemory(db, ctx, args);
  }
  if (name === "team_memory_finish") {
    return await finishTeamMemory(db, ctx, args);
  }
  if (name === "team_brief") {
    return await buildTeamBrief(db, ctx, now);
  }
  throw new Error(`Unknown team memory tool: ${name}`);
}

/** Reads live shared memory items for the trusted owner and tenant via SQL RPC. */
export async function readTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  args: Record<string, unknown>,
): Promise<TeamMemoryReadResult> {
  const scope = parseOptionalScope(args.scope);
  const key = parseOptionalString(args.key);
  const query = parseOptionalString(args.query)?.toLowerCase();
  const items = await rpcReadTeamMemory(db, ctx, { scope, key });
  const filtered = query
    ? items.filter(
        (i) =>
          i.key.toLowerCase().includes(query) ||
          i.content.toLowerCase().includes(query) ||
          i.source.toLowerCase().includes(query),
      )
    : items;
  const { groups, omitted } = fitAnswer([filtered]);
  return { items: groups[0], count: filtered.length, omitted };
}

/** Writes or updates one shared memory item via the atomic team_memory_write SQL RPC. */
export async function writeTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  args: Record<string, unknown>,
): Promise<TeamMemoryWriteResult> {
  const scope = parseRequiredScope(args.scope);
  const key = parseRequiredKey(args.key);
  const content = parseRequiredContent(args.content);
  const source = resolveSourceTag(ctx.caller);

  return await rpcWriteTeamMemory(db, ctx, { scope, key, content, source });
}

/** Closes one open item for every agent: it goes, and its outcome stays visible for 36 hours. */
export async function finishTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  args: Record<string, unknown>,
): Promise<TeamMemoryFinishResult> {
  return await rpcFinishTeamMemory(db, ctx, {
    key: parseRequiredKey(args.key, "team_memory_finish"),
    outcome: parseRequiredContent(args.outcome, "team_memory_finish: outcome"),
    source: resolveSourceTag(ctx.caller),
  });
}

/** The brief's group of an item: today's checks are part of the short items. */
function briefGroupOf(item: TeamMemoryItem) {
  const group = groupOf(item);
  return group === "daily" ? "short" : group;
}

/** Builds the owner's first-turn brief: the last release, open and finished work, then the rest by horizon. */
export async function buildTeamBrief(
  db: DbClient,
  ctx: TeamMemoryContext,
  now: Date = new Date(),
): Promise<TeamBriefResult> {
  const items = await rpcReadTeamMemory(db, ctx, {});
  // In the order they get room when the memory is longer than one answer.
  const { groups, omitted } = fitAnswer(
    (["release", "open", "long", "done", "short", "medium"] as const).map(
      (group) => items.filter((item) => briefGroupOf(item) === group),
    ),
  );
  const [latestRelease, open, standingRules, recentlyDone, short, medium] =
    groups;
  return {
    latest_release: latestRelease,
    open,
    recently_done: recentlyDone,
    standing_rules: standingRules,
    medium,
    short,
    count: items.length,
    omitted,
    generated_at: now.toISOString(),
  };
}
