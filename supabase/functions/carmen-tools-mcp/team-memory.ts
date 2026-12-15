import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  computeExpiresAt,
  MAX_ITEMS_PER_OWNER,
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
import { fetchLiveItems } from "./team-memory-store.ts";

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

/** Dispatches one of the team memory MCP tools using the trusted caller context. */
export async function executeTeamMemoryTool(
  db: DbClient,
  ctx: TeamMemoryContext,
  name: string,
  args: Record<string, unknown>,
  now: Date = new Date(),
): Promise<TeamMemoryReadResult | TeamMemoryWriteResult | TeamBriefResult> {
  if (name === "team_memory_read") {
    return await readTeamMemory(db, ctx, args, now);
  }
  if (name === "team_memory_write") {
    return await writeTeamMemory(db, ctx, args, now);
  }
  if (name === "team_brief") {
    return await buildTeamBrief(db, ctx, now);
  }
  throw new Error(`Unknown team memory tool: ${name}`);
}

/** Reads live shared memory items for the trusted owner and tenant. */
export async function readTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  args: Record<string, unknown>,
  now: Date = new Date(),
): Promise<TeamMemoryReadResult> {
  const scope = parseOptionalScope(args.scope);
  const key = parseOptionalString(args.key);
  const query = parseOptionalString(args.query)?.toLowerCase();
  const items = await fetchLiveItems(db, ctx, now, { scope, key });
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

/** Writes or updates one shared memory item, enforcing the 60-item cap per owner. */
export async function writeTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  args: Record<string, unknown>,
  now: Date = new Date(),
): Promise<TeamMemoryWriteResult> {
  const scope = parseRequiredScope(args.scope);
  const key = parseRequiredKey(args.key);
  const content = parseRequiredContent(args.content);
  const source = resolveSourceTag(ctx.caller);
  const expiresAt = computeExpiresAt(scope, now);

  const { error: delErr } = await db
    .from("carmen_shared_memory")
    .delete()
    .eq("tenant_id", ctx.tenantId)
    .eq("user_id", ctx.userId)
    .lte("expires_at", now.toISOString());
  if (delErr) {
    throw new Error(`team_memory_write cleanup failed: ${delErr.message}`);
  }

  const { count, error: countErr } = await db
    .from("carmen_shared_memory")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", ctx.tenantId)
    .eq("user_id", ctx.userId)
    .neq("key", key)
    .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`);
  if (countErr) {
    throw new Error(
      `team_memory_write limit check failed: ${countErr.message}`,
    );
  }
  if ((count ?? 0) >= MAX_ITEMS_PER_OWNER) {
    throw new Error(
      `team_memory_write: owner already has ${MAX_ITEMS_PER_OWNER} items; forget some first`,
    );
  }

  const { error } = await db.from("carmen_shared_memory").upsert(
    {
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      scope,
      key,
      content,
      source_label: source,
      source_route_id: null,
      expires_at: expiresAt,
    },
    { onConflict: "tenant_id,user_id,key" },
  );
  if (error) {
    throw new Error(`team_memory_write failed: ${error.message}`);
  }
  return { saved: true, scope, key, source, expires_at: expiresAt };
}

/** Builds the owner's first-turn brief: standing rules (long) plus latest medium and short items. */
export async function buildTeamBrief(
  db: DbClient,
  ctx: TeamMemoryContext,
  now: Date = new Date(),
): Promise<TeamBriefResult> {
  const items = await fetchLiveItems(db, ctx, now, {});
  return {
    standing_rules: items.filter((i) => i.scope === "long"),
    medium: items.filter((i) => i.scope === "medium"),
    short: items.filter((i) => i.scope === "short"),
    count: items.length,
    generated_at: now.toISOString(),
  };
}
