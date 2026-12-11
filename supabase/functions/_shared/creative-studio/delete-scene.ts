import { sceneAt } from "./scenes-db.ts";
import type { StudioCall } from "./values.ts";

/** delete_scene: deletes the numbered scene once the user confirmed. */
export async function deleteScene(
  { supabase, tenantId, args }: StudioCall,
  scenes: Array<Record<string, unknown>>,
) {
  const scene = sceneAt(scenes, args.scene_number);
  if (!scene) {
    return { error: `אין סצנה ${args.scene_number}` };
  }
  if (args.confirmed !== true) {
    return {
      needs_confirmation: true,
      message: `למחוק את סצנה ${args.scene_number} (${scene.title || "ללא שם"})? אשרו ואמחק.`,
    };
  }
  const { error } = await supabase
    .from("marketing_video_scenes")
    .delete()
    .eq("id", scene.id)
    .eq("tenant_id", tenantId);
  if (error) {
    return { error: error.message };
  }
  return { deleted: true, scene_number: Number(args.scene_number) };
}
