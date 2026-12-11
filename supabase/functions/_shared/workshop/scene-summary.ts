import { asRecord } from "./record.ts";
import type { SceneRow } from "./scene-update.ts";

/** The scene as Carmen and the board see it after the change. */
export function sceneSummary(scene: SceneRow, number: number) {
  const meta = asRecord(scene.meta);
  return {
    scene_id: scene.id,
    number,
    title: String(scene.title ?? ""),
    duration_s: Number(scene.duration_s) || 0,
    overlay_text: String(scene.overlay_text ?? ""),
    voiceover_text: String(scene.voiceover_text ?? ""),
    motion_prompt: String(scene.motion_prompt ?? ""),
    visual_prompt: String(scene.visual_prompt ?? "").slice(0, 300),
    lipsync: meta.lipsync === true,
    dialogue: String(meta.dialogue ?? ""),
    speaker: String(meta.speaker ?? ""),
    chosen_voice: meta.chosen_voice === true,
    ...(typeof meta.skin_switch === "boolean"
      ? { skin_switch: meta.skin_switch }
      : {}),
    has_still: Boolean(scene.still_asset_id),
    has_clip: Boolean(scene.clip_asset_id),
    clip_outdated: scene.clip_stale === true,
  };
}
