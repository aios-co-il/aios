import { finalError } from "../guard.ts";
import { spokenLine } from "../narration.ts";
import type { SourceScene } from "../compose/types.ts";
import { loadSceneAssets } from "./film-assets.ts";
import { loadNarrationPlan } from "./film-narration.ts";
import { sourceScene } from "./film-scene.ts";
import { rowsOf } from "./rows.ts";
import type { SceneRow, VideoRun } from "./types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/**
 * What the film is made of, read from the database for the run's tenant: every scene with a clip
 * in order with their current clip and voice, and the newest music bed. run.input only
 * says the aspect, so a hand-written run cannot point the worker at other files.
 */
export async function loadFilmSources(
  db: Pick<SupabaseRest, "select">,
  run: Pick<VideoRun, "item_id" | "tenant_id">,
) {
  const scenes = rowsOf<SceneRow>(
    await db.select(
      "marketing_video_scenes",
      `item_id=eq.${run.item_id}&tenant_id=eq.${run.tenant_id}&clip_asset_id=not.is.null&select=id,position,overlay_text,voiceover_text,duration_s,clip_asset_id,voice_asset_id,still_asset_id,meta&order=position`,
    ),
  );
  const assetOf = await loadSceneAssets(db, run, scenes);
  const plan = await loadNarrationPlan(db, run, scenes, assetOf);
  const { narrationPath } = plan;
  const mapped = scenes
    .map((scene) => sourceScene(scene, { ...plan, assetOf }))
    .filter((scene): scene is SourceScene & { clipPath: string } =>
      Boolean(scene.clipPath),
    );
  const missingNarration = mapped.some(
    (scene) =>
      spokenLine(scene.voiceoverText) && !narrationPath && !scene.voicePath,
  );
  if (missingNarration) {
    throw finalError("render: narration missing");
  }
  return {
    scenes: mapped,
    musicPath: plan.musicPath,
    narrationPath,
    narrationAlignment: plan.narrationAlignment,
  };
}
