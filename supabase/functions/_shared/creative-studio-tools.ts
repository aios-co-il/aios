import type { TablesInsert, TablesUpdate } from "./database.types.ts";

/**
 * Carmen tools for the Creative studio chat. Plain TypeScript, no Deno APIs.
 *
 * Two kinds of tools:
 * - Data tools change the project directly (settings, brand assets, scene text). The studio
 *   follows marketing_work_items and marketing_video_scenes, so the change shows up live.
 * - studio_ui_action asks the open studio to run one of its own buttons (generate, produce,
 *   animate, approve, focus). The studio runs it through the same handler and the same cost
 *   confirmation as a click, so chat and buttons can never drift apart and nothing paid
 *   runs without the user's approval on screen.
 *
 * Every call loads the project inside the caller's tenant first and checks client access;
 * the agent runs with the service role, so RLS does not apply here.
 */
import { attachToProject } from "./creative-studio/attach.ts";
import { changeScene } from "./creative-studio/scenes.ts";
import { isCreativeStudioTool } from "./creative-studio/schemas.ts";
import { updateStudioSettings } from "./creative-studio/settings.ts";
import { getStudioState } from "./creative-studio/state.ts";
import { studioUiAction } from "./creative-studio/ui-action.ts";
import { asRecord, type Project } from "./creative-studio/values.ts";

/** Project payload is an opaque JSON transport boundary; other columns use generated fields. */
type StudioProjectUpdate = Omit<
  TablesUpdate<"marketing_work_items">,
  "payload"
> & { payload?: unknown };

type QueryResult = { data: unknown; error: { message: string } | null };

export interface CreativeStudioQuery extends PromiseLike<QueryResult> {
  select(columns: string): CreativeStudioQuery;
  eq(
    column: "id" | "item_id" | "tenant_id",
    value: unknown,
  ): CreativeStudioQuery;
  order(column: string): CreativeStudioQuery;
  single(): PromiseLike<QueryResult>;
  maybeSingle(): PromiseLike<QueryResult>;
}

export interface CreativeStudioTable {
  select(columns: string): CreativeStudioQuery;
  update(
    values: StudioProjectUpdate | TablesUpdate<"marketing_video_scenes">,
  ): CreativeStudioQuery;
  insert(values: TablesInsert<"marketing_video_scenes">): CreativeStudioQuery;
  delete(): CreativeStudioQuery;
}

/** Only the builder methods the studio tools call; the generated-schema client satisfies it. */
export interface CreativeStudioDb {
  from(
    table: "marketing_work_items" | "marketing_video_scenes",
  ): CreativeStudioTable;
}

type Db = CreativeStudioDb;

/** Runs one Creative studio tool on the project args.item_id names, inside the caller's tenant. */
export async function executeCreativeStudioTool(
  supabase: Db,
  tenantId: string,
  name: string,
  args: Record<string, unknown>,
  assertClientAccess: (clientId: string) => Promise<void> = async () => {},
) {
  if (!isCreativeStudioTool(name)) {
    return { error: "כלי לא מוכר" };
  }
  const itemId = String(args.item_id ?? "").trim();
  if (!itemId) {
    return { error: "item_id נדרש" };
  }

  const loaded = await supabase
    .from("marketing_work_items")
    .select("id, title, client_id, current_stage_id, payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (loaded.error) {
    return { error: loaded.error.message };
  }
  if (!loaded.data) {
    return { error: "פרויקט לא נמצא" };
  }
  const project = {
    ...(loaded.data as Project),
    payload: asRecord((loaded.data as Project).payload),
  };
  if (project.client_id) {
    try {
      await assertClientAccess(project.client_id);
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "אין הרשאה ללקוח הזה",
      };
    }
  }
  const payload = project.payload;
  const video = asRecord(payload.video);
  const call = { supabase, tenantId, itemId, project, payload, video, args };
  if (name === "get_studio_state") {
    return getStudioState(call);
  }
  if (name === "update_studio_settings") {
    return updateStudioSettings(call);
  }
  if (name === "attach_to_project") {
    return attachToProject(call);
  }
  if (
    name === "edit_scene" ||
    name === "add_scene" ||
    name === "delete_scene"
  ) {
    return changeScene(name, call);
  }
  return studioUiAction(call);
}
