import type { SceneRow } from "./scene-update.ts";

/**
 * Text limits. The board's own edit (workshop_edit_scene_text) keeps the same ones for the texts
 * it changes, and save_video_storyboard caps speaker and dialogue alike.
 */
export const LIMITS = {
  title: 120,
  overlay_text: 300,
  voiceover_text: 2000,
  motion_prompt: 2000,
  visual_prompt: 4000,
  dialogue: 1000,
  speaker: 300,
} as const;

/** Whether the call gives this field (a null counts as not given). */
export function given(args: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(args, key) && args[key] !== null;
}

/** The value as trimmed text of at most max characters. */
export function clean(value: unknown, max: number) {
  return String(value ?? "")
    .trim()
    .slice(0, max);
}

/** The user's own video: a clip with no picture behind it. */
export function isOwnFootage(scene: SceneRow) {
  return Boolean(scene.clip_asset_id) && !scene.still_asset_id;
}
