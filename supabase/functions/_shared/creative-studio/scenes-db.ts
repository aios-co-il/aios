import type { Db, Project } from "./values.ts";

const SCENE_COLUMNS =
  "id, position, title, status, duration_s, visual_prompt, motion_prompt, overlay_text, voiceover_text, still_asset_id, clip_asset_id, voice_asset_id, clip_stale, meta";

/** The project's storyboard scenes, in order. */
export async function loadScenes(
  supabase: Db,
  tenantId: string,
  itemId: string,
) {
  const { data, error } = await supabase
    .from("marketing_video_scenes")
    .select(SCENE_COLUMNS)
    .eq("item_id", itemId)
    .eq("tenant_id", tenantId)
    .order("position");
  if (error) {
    throw new Error(error.message);
  }
  return (Array.isArray(data) ? data : []) as Array<Record<string, unknown>>;
}

/** The scene by its 1-based number, or null. */
export function sceneAt(
  scenes: Array<Record<string, unknown>>,
  number: unknown,
) {
  const index = Math.round(Number(number)) - 1;
  return Number.isInteger(index) && index >= 0 && index < scenes.length
    ? scenes[index]
    : null;
}

/** Saves the project's payload. */
export async function savePayload(
  supabase: Db,
  tenantId: string,
  project: Project,
  payload: Record<string, unknown>,
) {
  const { error } = await supabase
    .from("marketing_work_items")
    .update({ payload })
    .eq("id", project.id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw new Error(error.message);
  }
}
