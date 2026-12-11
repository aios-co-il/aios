import { clean, given, LIMITS } from "./scene-text.ts";
import type { SceneRow } from "./scene-update.ts";

/**
 * Writes the changed texts (title, on-screen text, narration, motion, picture description) and
 * the length into patch, naming each in changed. Returns an error for a length that is not a
 * positive number of seconds.
 */
export function applyTextChanges(
  scene: SceneRow,
  args: Record<string, unknown>,
  patch: Record<string, unknown>,
  changed: Array<string>,
): { error: string } | null {
  /** Writes one text field when the call changes it. */
  function setText(key: keyof typeof LIMITS & string) {
    if (!given(args, key)) {
      return;
    }
    const next = clean(args[key], LIMITS[key]);
    const current = (scene as unknown as Record<string, unknown>)[key];
    if (next === String(current ?? "").trim()) {
      return;
    }
    patch[key] = next;
    changed.push(key);
  }

  setText("title");
  setText("overlay_text");
  setText("voiceover_text");
  setText("motion_prompt");
  setText("visual_prompt");

  if (given(args, "duration_s")) {
    const seconds = Number(args.duration_s);
    if (!Number.isFinite(seconds) || seconds <= 0) {
      return { error: "duration_s חייב להיות מספר שניות חיובי." };
    }
    const next = Math.round(Math.min(Math.max(seconds, 0.5), 120) * 100) / 100;
    if (next !== Number(scene.duration_s)) {
      patch.duration_s = next;
      changed.push("duration_s");
    }
  }
  return null;
}
