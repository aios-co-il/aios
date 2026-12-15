import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  isTeamMemoryScope,
  MAX_ITEMS_PER_OWNER,
  type TeamMemoryContext,
  type TeamMemoryItem,
  type TeamMemoryScope,
} from "./team-memory-schema.ts";

/** Fetches live items from carmen_shared_memory scoped to the trusted tenant and user. */
export async function fetchLiveItems(
  db: DbClient,
  ctx: TeamMemoryContext,
  now: Date,
  filters: { scope?: TeamMemoryScope; key?: string },
): Promise<Array<TeamMemoryItem>> {
  let req = db
    .from("carmen_shared_memory")
    .select("scope, key, content, source_label, updated_at, expires_at")
    .eq("tenant_id", ctx.tenantId)
    .eq("user_id", ctx.userId)
    .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`)
    .order("updated_at", { ascending: false })
    .limit(MAX_ITEMS_PER_OWNER);

  if (filters.scope) {
    req = req.eq("scope", filters.scope);
  }
  if (filters.key) {
    req = req.eq("key", filters.key);
  }

  const { data, error } = await req;
  if (error) {
    throw new Error(`team_memory_read failed: ${error.message}`);
  }

  return (data ?? [])
    .filter((row) => isTeamMemoryScope(row.scope))
    .map((row) => ({
      scope: row.scope as TeamMemoryScope,
      key: row.key,
      content: row.content,
      source: row.source_label,
      updated_at: row.updated_at,
      expires_at: row.expires_at,
    }));
}
