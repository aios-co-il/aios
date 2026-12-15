import type { DbClient } from "./supabase-clients.ts";
import { isVideoDirectorTool } from "./video-director/catalog.ts";
import type { DirectorProject } from "./video-director/project.ts";
import { readStoryboard } from "./video-director/storyboard.ts";
import { queueFilm } from "./video-director/film.ts";

/** Carmen tools for the video director skin. Plain TypeScript, no Deno APIs. */

export {
  VIDEO_DIRECTOR_TOOLS,
  isVideoDirectorTool,
} from "./video-director/catalog.ts";

/**
 * Runs with the service-role client, so RLS does not apply: every call first loads the
 * project inside the caller's tenant and checks client access before touching it.
 */
export async function executeVideoDirectorTool(
  supabase: DbClient,
  tenantId: string,
  name: string,
  args: Record<string, unknown>,
  assertClientAccess: (clientId: string) => Promise<void> = async () => {},
) {
  const itemId = String(args.item_id ?? "").trim();

  if (!itemId) {
    return { error: "item_id נדרש" };
  }

  if (!isVideoDirectorTool(name)) {
    return { error: "כלי לא מוכר" };
  }

  const item = await supabase
    .from("marketing_work_items")
    .select("id, title, client_id, current_stage_id, payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (item.error) {
    return { error: item.error.message };
  }

  if (!item.data) {
    return { error: "פרויקט לא נמצא" };
  }

  const project = item.data as DirectorProject;

  if (project.client_id) {
    try {
      await assertClientAccess(project.client_id);
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "אין הרשאה ללקוח הזה",
      };
    }
  }

  if (name === "get_video_storyboard") {
    return readStoryboard(supabase, tenantId, itemId, project);
  }

  if (name === "render_video_film") {
    return queueFilm(supabase, project, args);
  }

  return { error: "כלי לא מוכר" };
}
