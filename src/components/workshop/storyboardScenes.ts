/**
 * The storyboard as the workshop board shows it: one card per marketing_video_scenes row, in
 * film order, with the scene's current picture or clip and what state it is in.
 */

export type SceneState =
  "no_picture" | "picture" | "working" | "clip_ready" | "clip_stale" | "failed";

/** The columns the board reads from marketing_video_scenes. */
export const BOARD_SCENE_COLUMNS =
  "id,item_id,position,title,overlay_text,voiceover_text,motion_prompt,duration_s,status,still_asset_id,clip_asset_id,clip_stale,meta";

export interface SceneRow {
  id: string;
  position: number | string;
  title: string | null;
  overlay_text: string | null;
  voiceover_text: string | null;
  motion_prompt: string | null;
  duration_s: number | string | null;
  status: string | null;
  still_asset_id: string | null;
  clip_asset_id: string | null;
  clip_stale: boolean | null;
  meta: unknown;
}

export interface SceneAsset {
  id: string;
  url: string | null;
}

export interface StoryboardScene {
  id: string;
  /** 1-based place in the film, as the board and the chat call it ("סצנה 3"). */
  number: number;
  title: string;
  overlayText: string;
  voiceover: string;
  /** meta.dialogue as stored; on a talking scene the spoken line falls back to the narration. */
  dialogue: string;
  lipsync: boolean;
  speaker: string;
  motionPrompt: string;
  durationS: number;
  state: SceneState;
  stillUrl: string | null;
  clipUrl: string | null;
}

/** The texts the user may change on the board (workshop_edit_scene_text). */
export interface SceneTextPatch {
  overlay_text?: string;
  voiceover_text?: string;
  dialogue?: string;
}

export const SCENE_STATE_LABELS: Record<SceneState, string> = {
  no_picture: "אין תמונה",
  picture: "יש תמונה",
  working: "בעבודה",
  clip_ready: "קליפ מוכן",
  clip_stale: "הקליפ לא עדכני",
  failed: "נכשלה",
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function numberOr(value: unknown, fallback: number) {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed)
    ? parsed
    : fallback;
}

export function sceneState(row: SceneRow): SceneState {
  if (row.status === "failed") {
    return "failed";
  }
  if (row.status === "still_generating" || row.status === "clip_generating") {
    return "working";
  }
  if (row.clip_asset_id) {
    return row.clip_stale ? "clip_stale" : "clip_ready";
  }
  return row.still_asset_id ? "picture" : "no_picture";
}

/** Scene rows (any order) and their assets → the board's cards, numbered by position. */
export function storyboardScenes(
  rows: Array<SceneRow>,
  assets: Map<string, SceneAsset>,
): Array<StoryboardScene> {
  return [...rows]
    .sort((a, b) => numberOr(a.position, 0) - numberOr(b.position, 0))
    .map((row, index) => {
      const meta = asRecord(row.meta);
      const still = row.still_asset_id ? assets.get(row.still_asset_id) : null;
      const clip = row.clip_asset_id ? assets.get(row.clip_asset_id) : null;
      return {
        id: row.id,
        number: index + 1,
        title: text(row.title).trim(),
        overlayText: text(row.overlay_text),
        voiceover: text(row.voiceover_text),
        dialogue: text(meta.dialogue),
        lipsync: meta.lipsync === true,
        speaker: text(meta.speaker).trim(),
        motionPrompt: text(row.motion_prompt).trim(),
        durationS: numberOr(row.duration_s, 3),
        state: sceneState(row),
        stillUrl: still?.url ?? null,
        clipUrl: clip?.url ?? null,
      };
    });
}

/** The board's copy of the storyboard with one scene's new texts, shown before the save returns. */
export function applySceneEdit(
  scenes: Array<StoryboardScene>,
  sceneId: string,
  patch: SceneTextPatch,
): Array<StoryboardScene> {
  return scenes.map((scene) =>
    scene.id === sceneId
      ? {
          ...scene,
          overlayText: patch.overlay_text ?? scene.overlayText,
          voiceover: patch.voiceover_text ?? scene.voiceover,
          dialogue: patch.dialogue ?? scene.dialogue,
        }
      : scene,
  );
}
