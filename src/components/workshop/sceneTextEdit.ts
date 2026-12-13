/**
 * A scene's texts as the board's edit form shows and saves them: the spoken line of a talking
 * scene, the form's starting draft, and the patch of what the user really changed.
 */

import { talkingLine } from "../../../supabase/functions/_shared/workshop/talking.ts";
import type { SceneTextPatch, StoryboardScene } from "./storyboardScenes";

/**
 * What a talking scene's character says: its dialogue, else its narration. Kept in step with
 * public.video_talking_line, which the production uses.
 */
export function spokenLine(scene: StoryboardScene) {
  return talkingLine(
    { lipsync: scene.lipsync, dialogue: scene.dialogue },
    scene.voiceover,
  );
}

/** The three texts of a scene as the edit form starts them. */
export function sceneDraft(scene: StoryboardScene) {
  return {
    overlay_text: scene.overlayText,
    voiceover_text: scene.voiceover,
    dialogue: scene.lipsync ? spokenLine(scene) : scene.dialogue,
  };
}

/** Only the texts the user really changed; null when nothing did. */
export function changedText(
  scene: StoryboardScene,
  draft: Required<SceneTextPatch>,
): SceneTextPatch | null {
  const start = sceneDraft(scene);
  const patch: SceneTextPatch = {};
  if (draft.overlay_text.trim() !== start.overlay_text.trim()) {
    patch.overlay_text = draft.overlay_text.trim();
  }
  if (draft.voiceover_text.trim() !== start.voiceover_text.trim()) {
    patch.voiceover_text = draft.voiceover_text.trim();
  }
  if (scene.lipsync && draft.dialogue.trim() !== start.dialogue.trim()) {
    patch.dialogue = draft.dialogue.trim();
  }
  return Object.keys(patch).length > 0 ? patch : null;
}
