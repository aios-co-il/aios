import { asRecord } from "./values.ts";
import type { SceneFields, StudioCall } from "./values.ts";

/** add_scene: inserts a scene after the given number (default: at the end) and focuses it. */
export async function addScene(
  { supabase, tenantId, itemId, args }: StudioCall,
  scenes: Array<Record<string, unknown>>,
  fields: SceneFields,
) {
  const after =
    args.after_scene_number === undefined || args.after_scene_number === null
      ? scenes.length
      : Math.max(
          0,
          Math.min(scenes.length, Math.round(Number(args.after_scene_number))),
        );
  const before = scenes[after - 1];
  const nextScene = scenes[after];
  const position = nextScene
    ? before
      ? (Number(before.position) + Number(nextScene.position)) / 2
      : Number(nextScene.position) - 1
    : before
      ? Number(before.position) + 1
      : 1;
  const { data, error } = await supabase
    .from("marketing_video_scenes")
    .insert({
      tenant_id: tenantId,
      item_id: itemId,
      position,
      title: fields.title ?? `סצנה ${after + 1}`,
      shot: "Medium shot",
      visual_prompt: fields.visual_prompt ?? "",
      motion_prompt: fields.motion_prompt ?? "",
      overlay_text: fields.overlay_text ?? "",
      voiceover_text: fields.voiceover_text ?? "",
      duration_s: fields.duration_s ?? 3,
    })
    .select("id")
    .single();
  if (error) {
    return { error: error.message };
  }
  return {
    added: true,
    scene_number: after + 1,
    ui_action: { type: "focus_scene", scene_id: asRecord(data).id },
  };
}
