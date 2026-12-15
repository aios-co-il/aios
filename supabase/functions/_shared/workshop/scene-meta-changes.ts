import { isSceneTransition } from "./film-look.ts";
import { isSceneOverlay } from "./scene-overlays.ts";
import { clean, given, LIMITS } from "./scene-text.ts";
import { isTitleEmphasis } from "./title-emphasis.ts";
import { isTitleSize, isTitleStyle } from "./title-styles.ts";

/**
 * The scene's meta with the call's changes merged over it: the talking line and speaker, lip
 * sync, the skin switch, the text style, size and emphasis, the overlay and the transition.
 * Names each change in changed; metaChanged says whether anything in meta changed.
 */
export function applyMetaChanges(
  meta: Record<string, unknown>,
  args: Record<string, unknown>,
  ownPicture: boolean,
  changed: Array<string>,
) {
  // The talking part lives in meta, merged over what the scene already holds.
  const nextMeta: Record<string, unknown> = { ...meta };
  let metaChanged = false;
  /** Writes the talking line or its speaker when the call changes it. */
  function setMeta(key: "dialogue" | "speaker") {
    if (!given(args, key)) {
      return;
    }
    const next = clean(args[key], LIMITS[key]);
    if (next === String(meta[key] ?? "").trim()) {
      return;
    }
    nextMeta[key] = next;
    changed.push(key);
    metaChanged = true;
  }

  setMeta("dialogue");
  setMeta("speaker");
  if (
    typeof args.lipsync === "boolean" &&
    args.lipsync !== (meta.lipsync === true)
  ) {
    nextMeta.lipsync = args.lipsync;
    changed.push("lipsync");
    metaChanged = true;
  }
  // The cut into this scene as a skin switch (the Remotion film's flash), or not: assembly only.
  if (
    typeof args.skin_switch === "boolean" &&
    args.skin_switch !== meta.skin_switch
  ) {
    nextMeta.skin_switch = args.skin_switch;
    changed.push("skin_switch");
    metaChanged = true;
  }
  // How the scene's text enters, how large it is and how its key words are emphasised
  // (title-styles.ts, title-emphasis.ts), the graphics over its picture (scene-overlays.ts) and
  // the transition into it (film-look.ts): assembly only.
  for (const [key, valid] of [
    ["title_style", isTitleStyle],
    ["title_size", isTitleSize],
    ["title_emphasis", isTitleEmphasis],
    ["scene_overlay", isSceneOverlay],
    ["transition", isSceneTransition],
  ] as const) {
    if (valid(args[key]) && args[key] !== meta[key]) {
      nextMeta[key] = args[key];
      changed.push(key);
      metaChanged = true;
    }
  }
  // A picture of the user's that starts talking says its line in the project's chosen voice.
  if (
    nextMeta.lipsync === true &&
    ownPicture &&
    nextMeta.chosen_voice !== true
  ) {
    nextMeta.chosen_voice = true;
    metaChanged = true;
  }
  return { nextMeta, metaChanged };
}
