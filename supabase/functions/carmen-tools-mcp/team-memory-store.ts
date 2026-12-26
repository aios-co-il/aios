import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  isTeamMemoryScope,
  type TeamMemoryContext,
  type TeamMemoryFinishResult,
  type TeamMemoryItem,
  type TeamMemoryScope,
  type TeamMemorySource,
  type TeamMemoryWriteResult,
} from "./team-memory-schema.ts";

/** Minimal RPC surface for team-memory tests. Production code uses {@link DbClient}. */
export type TeamMemoryRpcClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/** Calls the service-role team_memory_read SQL RPC scoped to the trusted tenant and user. */
export async function rpcReadTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  filters: { scope?: TeamMemoryScope; key?: string },
): Promise<Array<TeamMemoryItem>> {
  const { data, error } = await db.rpc("team_memory_read", {
    p_tenant_id: ctx.tenantId,
    p_user_id: ctx.userId,
    p_scope: filters.scope,
    p_key: filters.key,
  });
  if (error) {
    throw new Error(`team_memory_read failed: ${error.message}`);
  }
  if (!Array.isArray(data)) {
    throw new Error("team_memory_read returned no list");
  }

  const items: Array<TeamMemoryItem> = [];
  for (const row of data) {
    if (
      typeof row === "object" &&
      row !== null &&
      isTeamMemoryScope((row as Record<string, unknown>).scope)
    ) {
      const r = row as Record<string, unknown>;
      items.push({
        scope: r.scope as TeamMemoryScope,
        key: String(r.key ?? ""),
        content: String(r.content ?? ""),
        source: String(r.source ?? ""),
        updated_at: String(r.updated_at ?? ""),
        expires_at: typeof r.expires_at === "string" ? r.expires_at : null,
      });
    }
  }
  return items;
}

/** Calls the service-role team_memory_write SQL RPC scoped to the trusted tenant and user. */
export async function rpcWriteTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  input: {
    scope: TeamMemoryScope;
    key: string;
    content: string;
    source: TeamMemorySource;
  },
): Promise<TeamMemoryWriteResult> {
  const { data, error } = await db.rpc("team_memory_write", {
    p_tenant_id: ctx.tenantId,
    p_user_id: ctx.userId,
    p_scope: input.scope,
    p_key: input.key,
    p_content: input.content,
    p_source_label: input.source,
  });
  if (error) {
    throw new Error(`team_memory_write failed: ${error.message}`);
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    saved: true,
    scope: input.scope,
    key: input.key,
    source: input.source,
    expires_at: typeof row.expires_at === "string" ? row.expires_at : null,
  };
}

/** Calls the service-role team_memory_finish SQL RPC scoped to the trusted tenant and user. */
export async function rpcFinishTeamMemory(
  db: DbClient,
  ctx: TeamMemoryContext,
  input: { key: string; outcome: string; source: TeamMemorySource },
): Promise<TeamMemoryFinishResult> {
  const { data, error } = await db.rpc("team_memory_finish", {
    p_tenant_id: ctx.tenantId,
    p_user_id: ctx.userId,
    p_key: input.key,
    p_outcome: input.outcome,
    p_source_label: input.source,
  });
  if (error) {
    throw new Error(`team_memory_finish failed: ${error.message}`);
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    finished: true,
    key: String(row.key ?? input.key),
    closed_open_item: row.closed_open_item === true,
  };
}
