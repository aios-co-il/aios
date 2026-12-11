import {
  titleEmphasisOf,
  titleSizeOf,
  titleStyleOf,
} from "../compose/title-style.ts";
import { sceneTransitionOf } from "../compose/film-look.ts";
import { sceneOverlayOf } from "../compose/scene-overlay.ts";
import type { SourceScene } from "../compose/types.ts";
import {
  isTalkingScene,
  narrationLine,
  spokenLine,
  talkingLine,
} from "../narration.ts";
import { AUDIO_DRIVEN_LIPSYNC } from "../providers/index.ts";
import type { AssetOf } from "./film-assets.ts";
import { metaOf } from "./rows.ts";
import type { AssetRow, SceneRow } from "./types.ts";

/** What every scene's mapping needs from the whole film. */
export interface FilmContext {
  assetOf: AssetOf;
  narrationPath: string | null | undefined;
  hasTalking: boolean;
}

/** One scene as the film uses it: its clip, still, voice, lip sync, text style and transition. */
export function sourceScene(scene: SceneRow, film: FilmContext): SourceScene {
  const { assetOf } = film;
  const clip = assetOf(scene.clip_asset_id);
  const clipMeta = metaOf(clip);
  // A clip that speaks (one-shot talking clip or a lip-sync pass) carries its own line.
  // The manifest then keeps the camera still, plays the clip audio, ducks the music and
  // stretches the scene to the probed clip length. One made for an older line is muted
  // and the scene's current line plays as a voiceover.
  const spokeOldLine =
    clipMeta.lipsync === true &&
    spokenLine(clipMeta.dialogue) !== talkingLine(scene);
  const clipTalks = clipMeta.lipsync === true && !spokeOldLine;
  const voicePath = voicePathOf(scene, clipTalks, film);
  // The voice file that drove the lips (a lip-sync pass of this very line, not a clip that
  // speaks in its engine's own voice), and the animated clip the lip sync was made beside.
  const lineVoice =
    clipTalks && clipMeta.source_kind ? assetOf(clipMeta.voice_asset_id) : null;
  const spokenAlignment =
    lineVoice?.type === "voiceover" &&
    // A lip sync whose mouth follows the voice file keeps the line's word timings.
    AUDIO_DRIVEN_LIPSYNC.has(String(clipMeta.provider)) &&
    String(metaOf(lineVoice).text ?? "") === talkingLine(scene)
      ? metaOf(lineVoice).alignment || null
      : null;
  const motionClip = clipTalks ? assetOf(clipMeta.motion_clip_asset_id) : null;
  const voice = voicePath ? assetOf(scene.voice_asset_id) : null;
  const still = assetOf(scene.still_asset_id);
  const sceneMeta = metaOf(scene);
  // Which picture the scene shows, by its source (a material keeps its asset id across
  // scenes), and the skin it wears: two scenes in a row in other skins are a skin switch.
  /** Returns the picture source of an asset: its material id, else its URL. */
  function source(asset: AssetRow | undefined) {
    return asset?.url ? metaOf(asset).asset_id || asset.url : null;
  }
  const skinRef =
    typeof sceneMeta.reference_url === "string" &&
    sceneMeta.reference_url.trim()
      ? sceneMeta.reference_url.trim()
      : null;
  return {
    id: scene.id,
    position: scene.position,
    overlayText: scene.overlay_text,
    voiceoverText: narrationLine(scene),
    durationS: scene.duration_s,
    clipPath: clip?.url || null,
    clipProvider: clipMeta.provider || null,
    stillPath: still?.url || null,
    skinSwitch:
      typeof sceneMeta.skin_switch === "boolean" ? sceneMeta.skin_switch : null,
    skinRef,
    pictureKey: skinRef || source(still) || source(clip),
    // The scene's own text style, size and emphasis, over the film's (title-style.ts).
    titleStyle: titleStyleOf(sceneMeta.title_style),
    titleSize: titleSizeOf(sceneMeta.title_size),
    titleEmphasis: titleEmphasisOf(sceneMeta.title_emphasis),
    // The graphics over the scene's picture, over the film's (scene-overlay.ts).
    sceneOverlay: sceneOverlayOf(sceneMeta.scene_overlay),
    // The transition Carmen chose into the scene, over the film's cycle (film-look.ts).
    transition: sceneTransitionOf(sceneMeta.transition),
    voicePath,
    voiceAlignment: voice ? metaOf(voice).alignment || null : null,
    lipsync: clipTalks,
    spokenText: clipTalks ? talkingLine(scene) : "",
    spokenAlignment,
    moveClipPath:
      motionClip?.type === "video_clip" ? motionClip.url || null : null,
    muteClip: spokeOldLine,
  };
}

/** The voiceover file a scene plays, or null when its clip talks or a narration take covers it. */
function voicePathOf(scene: SceneRow, clipTalks: boolean, film: FilmContext) {
  const { assetOf, narrationPath, hasTalking } = film;
  // A talking clip carries the line. One that does not (its lip sync failed) still plays
  // the line as a voiceover.
  if (clipTalks) {
    return null;
  }
  if (isTalkingScene(scene)) {
    return ownVoice(scene, talkingLine(scene), assetOf);
  }
  // Narration removed from the storyboard leaves its old voice asset linked; drop it.
  const line = narrationLine(scene);
  if (!line || narrationPath) {
    return null;
  }
  if (hasTalking) {
    return ownVoice(scene, line, assetOf);
  }
  // Only a scene's own voiceover. A continuous narration linked here is the whole script.
  const voice = assetOf(scene.voice_asset_id);
  return voice?.type === "voiceover" ? voice.url || null : null;
}

/** The scene's own voiceover file, only when it speaks exactly this line. */
function ownVoice(scene: SceneRow, line: string, assetOf: AssetOf) {
  const voice = assetOf(scene.voice_asset_id);
  return voice?.url &&
    voice.type === "voiceover" &&
    String(metaOf(voice).text ?? "") === line
    ? voice.url
    : null;
}
