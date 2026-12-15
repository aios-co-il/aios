import { isTalkingScene, joinNarration, narrationLine } from "../narration.ts";
import type { AssetOf } from "./film-assets.ts";
import { metaOf, rowsOf } from "./rows.ts";
import type { AssetRow, RowMeta, SceneRow, VideoRun } from "./types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/**
 * The newest music bed and narration take, and whether that take can be laid across the film:
 * only when no scene talks, it reads the current script and every spoken scene has a clip.
 */
export async function loadNarrationPlan(
  db: Pick<SupabaseRest, "select">,
  run: Pick<VideoRun, "item_id" | "tenant_id">,
  scenes: Array<SceneRow>,
  assetOf: AssetOf,
) {
  const [music] = rowsOf<Pick<AssetRow, "url">>(
    await db.select(
      "marketing_assets",
      `item_id=eq.${run.item_id}&tenant_id=eq.${run.tenant_id}&type=eq.music&url=not.is.null&select=url&order=created_at.desc&limit=1`,
    ),
  );
  const [narration] = rowsOf<Pick<AssetRow, "url"> & { meta?: RowMeta | null }>(
    await db.select(
      "marketing_assets",
      `item_id=eq.${run.item_id}&tenant_id=eq.${run.tenant_id}&type=eq.narration&url=not.is.null&select=url,meta&order=created_at.desc&limit=1`,
    ),
  );
  const scriptRows = rowsOf<SceneRow>(
    await db.select(
      "marketing_video_scenes",
      `item_id=eq.${run.item_id}&tenant_id=eq.${run.tenant_id}&select=id,voiceover_text,clip_asset_id,meta&order=position`,
    ),
  );
  // A talking scene speaks from its own clip. One narration take laid across the film would
  // talk over it, so a storyboard with a talking scene is narrated scene by scene.
  const hasTalking = scriptRows.some(isTalkingScene);
  const script = joinNarration(scriptRows.map(narrationLine));
  const filmed = new Set(
    scenes
      .filter((scene) => assetOf(scene.clip_asset_id)?.url)
      .map((scene) => scene.id),
  );
  // One take spans the whole storyboard: laid over a film missing a spoken scene it would drift.
  const everySpokenSceneFilmed = scriptRows.every(
    (scene) => !narrationLine(scene) || filmed.has(scene.id),
  );
  const narrationPath =
    !hasTalking &&
    script &&
    everySpokenSceneFilmed &&
    String(narration?.meta?.text ?? "") === script
      ? narration.url
      : null;
  return {
    hasTalking,
    musicPath: music?.url || null,
    narrationPath,
    narrationAlignment: narrationPath
      ? metaOf(narration).alignment || null
      : null,
  };
}
