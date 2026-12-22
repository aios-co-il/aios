// One scene of a Workshop film as the composition takes it: its picture, text look and, in
// a v3 manifest, its voice, transition and clip levels.
import { unit, text } from "./tracks.mjs";
import {
  OVERLAYS,
  TITLE_EMPHASES,
  TITLE_SIZES,
  TITLE_STYLES,
} from "./vocabulary.mjs";

export function sceneProps(scene, v3) {
  return {
    id: scene.id,
    durationFrames: scene.frameCount,
    still: scene.still || null,
    // A finished design is shown whole (render-worker workshop-manifest.ts, keep_design).
    ...(scene.still && scene.fit === "contain" ? { fit: "contain" } : {}),
    // How the scene's text enters and how large it is (workshop-title-styles.ts).
    ...(TITLE_STYLES.includes(scene.titleStyle)
      ? { titleStyle: scene.titleStyle }
      : {}),
    ...(TITLE_SIZES.includes(scene.titleSize)
      ? { titleSize: scene.titleSize }
      : {}),
    ...(TITLE_EMPHASES.includes(scene.titleEmphasis)
      ? { titleEmphasis: scene.titleEmphasis }
      : {}),
    ...(OVERLAYS.includes(scene.overlay) ? { overlay: scene.overlay } : {}),
    clip: scene.clip || null,
    caption: text(scene.caption, 180),
    move: scene.move,
    ...(v3
      ? {
          voice: scene.voice || null,
          // The scene's short title over the captions: at most 32 characters
          // (render-worker kicker.ts KICKER_MAX_CHARS).
          kicker: scene.kicker ? text(scene.kicker, 32) : null,
          transition: scene.transition || "crossfade",
          transitionFrames: scene.transitionFrames ?? 0,
          lipsync: scene.lipsync === true,
          // A v3 manifest sets each clip's level; a missing one stays quiet under the mix.
          clipVolume: unit(scene.clipVolume, scene.lipsync ? 1 : 0.15),
          clipFrames:
            Number.isInteger(scene.clipFrames) && scene.clipFrames > 0
              ? scene.clipFrames
              : undefined,
          ...(scene.moveClip
            ? {
                moveClip: scene.moveClip,
                moveFrom: scene.moveFrom,
                moveFrames: scene.moveFrames,
              }
            : {}),
        }
      : // A v2 manifest keeps its look: muted clips and short crossfades.
        { transition: "crossfade", transitionFrames: 8, clipVolume: 0 }),
  };
}
