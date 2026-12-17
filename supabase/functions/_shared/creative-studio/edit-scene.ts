import { sceneAt } from "./scenes-db.ts";
import type { SceneFields, StudioCall } from "./values.ts";

/** edit_scene: updates the numbered scene's text fields and focuses it in the studio. */
export async function editScene(
  { supabase, tenantId, args }: StudioCall,
  scenes: Array<Record<string, unknown>>,
  fields: SceneFields,
) {
  const scene = sceneAt(scenes, args.scene_number);
  if (!scene) {
    return { error: `אין סצנה ${args.scene_number}` };
  }
  if (Object.keys(fields).length === 0) {
    return { error: "לא נמסר שדה לעדכון" };
  }
  const { error } = await supabase
    .from("marketing_video_scenes")
    .update(fields)
    .eq("id", scene.id)
    .eq("tenant_id", tenantId);
  if (error) {
    return { error: error.message };
  }
  return {
    updated: true,
    scene_number: Number(args.scene_number),
    needs_new_still: "visual_prompt" in fields,
    ui_action: { type: "focus_scene", scene_id: scene.id },
  };
}
