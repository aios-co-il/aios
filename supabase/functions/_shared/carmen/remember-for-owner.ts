/**
 * Writes to the memory a user's Claude projects and Carmen share, from Carmen's own side: what
 * the user asked to remember in a call, and what a finished call was about. Only for a user who
 * has projects in that org, since the shared memory is read for them alone.
 */
import type { DbClient } from "../supabase-clients.ts";
import { loadProjectRoutes } from "../project-routes/route.ts";
import { fitContent } from "./daily-memory.ts";
import type { SharedMemoryItem } from "./shared-memory.ts";

/** Whose memory: a trusted org and user, never taken from a request body unchecked. */
export type MemoryOwner = { tenantId: string; userId: string };

/** `no_projects`: the user has no Claude project in the org, so nothing would read the item. */
export type RememberOutcome = "saved" | "no_projects" | "failed";

const LOG = "[carmen-remember]";

/**
 * Saves one item under `key`, replacing an earlier one. `team_memory_write` checks the user's
 * membership and the item cap. Never throws: a failure is logged and reported as `failed`.
 */
export async function rememberForOwner(
  db: DbClient,
  owner: MemoryOwner,
  item: Pick<SharedMemoryItem, "scope" | "key" | "content">,
): Promise<RememberOutcome> {
  try {
    const routes = await loadProjectRoutes(db, owner.tenantId, owner.userId);
    if (routes.length === 0) {
      return "no_projects";
    }
    const { error } = await db.rpc("team_memory_write", {
      p_tenant_id: owner.tenantId,
      p_user_id: owner.userId,
      p_scope: item.scope,
      p_key: item.key,
      p_content: fitContent(item.content),
      p_source_label: "lilo",
    });
    if (error) {
      throw new Error(error.message);
    }
    return "saved";
  } catch (e) {
    console.error(
      `${LOG} ${item.key} not saved:`,
      e instanceof Error ? e.message : e,
    );
    return "failed";
  }
}
