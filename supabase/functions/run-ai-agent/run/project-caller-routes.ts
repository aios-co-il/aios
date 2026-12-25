import type { RunState } from "./state.ts";
import type { ProjectRoute } from "../../_shared/project-routes/match.ts";
import { loadProjectRoutes } from "../../_shared/project-routes/route.ts";

/**
 * The caller's routes. A failed read is logged and leaves the turn to Carmen as if the caller
 * had none: projects are an extra, never a reason for her turn to fail.
 */
export async function callerRoutes(
  run: RunState,
  userId: string,
): Promise<Array<ProjectRoute>> {
  try {
    return await loadProjectRoutes(run.supabase, run.resolvedTenantId, userId);
  } catch (error) {
    console.error(
      "[project-routes] routes not read; the turn goes on without them:",
      error instanceof Error ? error.message : String(error),
    );
    return [];
  }
}
