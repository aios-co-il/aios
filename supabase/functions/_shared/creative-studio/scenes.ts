import { addScene } from "./add-scene.ts";
import { deleteScene } from "./delete-scene.ts";
import { editScene } from "./edit-scene.ts";
import { loadScenes } from "./scenes-db.ts";
import { isVideo, text, type SceneFields, type StudioCall } from "./values.ts";

/**
 * edit_scene, add_scene and delete_scene on a video project: reads the scene fields the call
 * gives, then runs the named change.
 */
export async function changeScene(
  name: "edit_scene" | "add_scene" | "delete_scene",
  call: StudioCall,
) {
  const { supabase, tenantId, itemId, payload, args } = call;
  if (!isVideo(payload)) {
    return { error: "זה לא פרויקט וידאו" };
  }
  const scenes = await loadScenes(supabase, tenantId, itemId);
  const fields: SceneFields = {};
  for (const key of [
    "title",
    "visual_prompt",
    "motion_prompt",
    "overlay_text",
    "voiceover_text",
  ] as const) {
    const value = text(args[key]);
    if (value !== undefined) {
      fields[key] = value;
    }
  }
  if (args.duration_s !== undefined) {
    const seconds = Number(args.duration_s);
    if (!Number.isFinite(seconds)) {
      return { error: "duration_s לא תקין" };
    }
    fields.duration_s = Math.min(120, Math.max(0.5, seconds));
  }

  if (name === "edit_scene") {
    return editScene(call, scenes, fields);
  }
  if (name === "add_scene") {
    return addScene(call, scenes, fields);
  }
  return deleteScene(call, scenes);
}
