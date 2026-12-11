/**
 * One scene of the open film changed on request (workshop_update_scene). Plain TypeScript: works
 * out what to write and what the change costs later, without touching the database.
 *
 * Free in itself. What a change makes the next workshop_produce_video do:
 *   - text on screen and its style, size or emphasis, the graphics over the picture, narration,
 *     length, title, skin switch, the transition into the scene: assembled again, nothing
 *     re-animated;
 *   - motion: that scene's clip only is made again (the scene trigger marks it stale), priced in
 *     the production quote like any stale clip;
 *   - the talking line: recorded again and lip-synced on the scene's picture (queue_video_lipsync),
 *     with no new clip, when the line is in the chosen voice or the engine cannot speak. Only a
 *     clip that says the line itself (an engine that speaks, in its own voice), or one that
 *     talked and must not any more, is made again;
 *   - the frame description of a generated picture: only that picture waits for
 *     workshop_make_stills (paid, through its own quote).
 * The user's own pictures and videos are never replaced by invented ones.
 */

import { asRecord } from "./record.ts";
import { type SceneEngine, speaksNatively } from "./scene-engine.ts";
import { applyMetaChanges } from "./scene-meta-changes.ts";
import { sceneUpdateRefusal } from "./scene-refusal.ts";
import { applyTextChanges } from "./scene-text-changes.ts";
import { isOwnFootage } from "./scene-text.ts";
import { talkingLine } from "./talking.ts";

export interface SceneRow {
  id: string;
  position?: number;
  title?: string | null;
  duration_s?: number | string | null;
  visual_prompt?: string | null;
  motion_prompt?: string | null;
  overlay_text?: string | null;
  voiceover_text?: string | null;
  still_asset_id?: string | null;
  clip_asset_id?: string | null;
  clip_stale?: boolean | null;
  meta?: unknown;
}

export interface SceneUpdate {
  patch: Record<string, unknown>;
  changed: Array<string>;
  /** Only this scene's clip is made again in the next production. */
  clipRedo: boolean;
  /** The clip stays; the next production records the new line and lip-syncs it again. */
  lineRedo: boolean;
  /** This scene's generated picture no longer matches its description. */
  stillRedo: boolean;
}

/**
 * The write for one scene. `ownPicture`: the scene's still is a picture the user uploaded.
 * `engine`: the film's scene engine (payload.video.scene_engine), when one was chosen.
 * Returns an error in Carmen's words when the request cannot apply to this scene.
 */
export function planSceneUpdate(
  scene: SceneRow,
  args: Record<string, unknown>,
  {
    ownPicture = false,
    engine = null,
  }: { ownPicture?: boolean; engine?: SceneEngine | null } = {},
): SceneUpdate | { error: string } {
  const meta = asRecord(scene.meta);
  const footage = isOwnFootage(scene);
  const patch: Record<string, unknown> = {};
  const changed: Array<string> = [];
  const refusal = sceneUpdateRefusal(scene, args, { footage, ownPicture });
  if (refusal) {
    return refusal;
  }
  const badText = applyTextChanges(scene, args, patch, changed);
  if (badText) {
    return badText;
  }
  const { nextMeta, metaChanged } = applyMetaChanges(
    meta,
    args,
    ownPicture,
    changed,
  );
  if (metaChanged) {
    patch.meta = nextMeta;
  }

  const voiceover = String(patch.voiceover_text ?? scene.voiceover_text ?? "");
  const lineBefore = talkingLine(meta, scene.voiceover_text);
  const lineAfter = talkingLine(nextMeta, voiceover);
  if (nextMeta.lipsync === true && !lineAfter) {
    return {
      error:
        "לסצנה מדברת צריך משפט: dialogue (מה שהדמות אומרת למצלמה) או voiceover_text.",
    };
  }

  const hasClip = Boolean(scene.clip_asset_id) && !footage;
  const redoAsked = args.redo_clip === true;
  const lineChanged = lineBefore !== lineAfter;
  // A clip that carries the speech itself: an engine that speaks, in its own voice. A line in the
  // chosen voice, or on an engine that cannot speak, is lip-synced again without a new clip.
  const clipSpeaks =
    lineAfter !== "" &&
    nextMeta.chosen_voice !== true &&
    engine !== null &&
    speaksNatively(engine);
  const stoppedTalking = lineBefore !== "" && lineAfter === "";
  // The scene trigger already marks the clip stale on a motion change; the rest is marked here,
  // so the production quote prices the scene's new clip.
  const clipRedo =
    hasClip &&
    (redoAsked ||
      changed.includes("motion_prompt") ||
      (lineChanged && (clipSpeaks || stoppedTalking)));
  const lineRedo = hasClip && lineChanged && lineAfter !== "" && !clipRedo;
  if (clipRedo && scene.clip_stale !== true) {
    patch.clip_stale = true;
  }
  const stillRedo =
    changed.includes("visual_prompt") &&
    Boolean(scene.still_asset_id) &&
    !ownPicture;

  if (changed.length === 0 && !clipRedo) {
    return {
      error: redoAsked
        ? "לסצנה הזו עוד אין סרטון, וההפקה הבאה תנפיש אותה בכל מקרה."
        : "לא נשלח שום שינוי לסצנה: הערכים זהים למה שכבר יש בה.",
    };
  }
  return { patch, changed, clipRedo, lineRedo, stillRedo };
}
