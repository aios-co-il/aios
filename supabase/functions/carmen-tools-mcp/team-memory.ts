import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  parseOptionalScope,
  parseOptionalString,
  parseRequiredContent,
  parseRequiredKey,
  parseRequiredScope,
  resolveSourceTag,
  type TeamBriefResult,
  type TeamMemoryContext,
  type TeamMemoryReadResult,
  type TeamMemoryWriteResult,
} from "./team-memory-schema.ts";
import {
  rpcReadTeamMemory,
  rpcWriteTeamMemory,
  type TeamMemoryRpcClient,
} from "./team-memory-store.ts";

export {
  MAX_ITEMS_PER_OWNER,
  resolveSourceTag,
  type TeamMemoryContext,
} from "./team-memory-schema.ts";
export { TEAM_MEMORY_TOOLS } from "./team-memory-tools.ts";

/** Returns true when `name` is handled locally by the team memory module. */
export function isTeamMemoryTool(name: string): boolean {
  return (
    name === "team_memory_read" ||
    name === "team_memory_write" ||
    name === "team_brief"
  );
}

const MAX_TEXT = 60_000;

/** The tool's result as the text an MCP client receives, using the service client. */
export async function teamMemoryText(
  ctx: TeamMemoryContext,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const result = await executeTeamMemoryTool(serviceClient(), ctx, name, args);
  return JSON.stringify(result).slice(0, MAX_TEXT);
}

/** Dispatches one of the team memory MCP tools using the trusted caller context. */
export async function executeTeamMemoryTool(
  db: TeamMemoryRpcClient,
  ctx: TeamMemoryContext,
  name: string,
  args: Record<string, unknown>,
  now: Date = new Date(),
): Promise<TeamMemoryReadResult | TeamMemoryWriteResult | TeamBriefResult> {
  if (name === "team_memory_read") {
    return await readTeamMemory(db, ctx, args);
  }
  if (name === "team_memory_write") {
    return await writeTeamMemory(db, ctx, args);
  }
  if (name === "team_brief") {
    return await buildTeamBrief(db, ctx, now);
  }
  throw new Error(`Unknown team memory tool: ${name}`);
}

/** Reads live shared memory items for the trusted owner and tenant via SQL RPC. */
export async function readTeamMemory(
  db: TeamMemoryRpcClient,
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
  return { items: filtered, count: filtered.length };
}

/** Writes or updates one shared memory item via the atomic team_memory_write SQL RPC. */
export async function writeTeamMemory(
  db: TeamMemoryRpcClient,
  ctx: TeamMemoryContext,
  args: Record<string, unknown>,
): Promise<TeamMemoryWriteResult> {
  const scope = parseRequiredScope(args.scope);
  const key = parseRequiredKey(args.key);
  const content = parseRequiredContent(args.content);
  const source = resolveSourceTag(ctx.caller);

  return await rpcWriteTeamMemory(db, ctx, { scope, key, content, source });
}

/** Builds the owner's first-turn brief: standing rules (long) plus latest medium and short items. */
export async function buildTeamBrief(
  db: TeamMemoryRpcClient,
  ctx: TeamMemoryContext,
  now: Date = new Date(),
): Promise<TeamBriefResult> {
  const items = await rpcReadTeamMemory(db, ctx, {});
  return {
    standing_rules: items.filter((i) => i.scope === "long"),
    medium: items.filter((i) => i.scope === "medium"),
    short: items.filter((i) => i.scope === "short"),
    count: items.length,
    generated_at: now.toISOString(),
  };
}
