import { inList, metaOf, rowsOf } from "./rows.ts";
import type { AssetRow, SceneRow, VideoRun } from "./types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/** The asset behind an id a row points at, if the film has it. */
export type AssetOf = (id: string | null | undefined) => AssetRow | undefined;

/** The scenes' clip, voice and still assets, plus what each lip sync was made from, for the run's tenant. */
export async function loadSceneAssets(
  db: Pick<SupabaseRest, "select">,
  run: Pick<VideoRun, "item_id" | "tenant_id">,
  scenes: Array<SceneRow>,
): Promise<AssetOf> {
  const assetIds = scenes
    .flatMap((scene) => [
      scene.clip_asset_id,
      scene.voice_asset_id,
      scene.still_asset_id,
    ])
    .filter((id): id is string => Boolean(id));
  /** Assets by id, in the run's tenant only. */
  async function assetsByIds(ids: Array<string>) {
    return ids.length
      ? rowsOf<AssetRow>(
          await db.select(
            "marketing_assets",
            `id=in.${inList(ids)}&tenant_id=eq.${run.tenant_id}&select=id,type,url,meta`,
          ),
        )
      : [];
  }
  const assets = new Map<string, AssetRow>(
    (await assetsByIds(assetIds)).map((asset) => [asset.id, asset]),
  );
  /** Returns the asset row with this id, if the scene names one. */
  function assetOf(id: string | null | undefined): AssetRow | undefined {
    return id ? assets.get(id) : undefined;
  }
  // A lip sync of the still keeps the scene's animated clip (jobs/lipsync.ts), and the voice
  // line that drove its lips: the move after the line, and the line's word timings.
  const lipsyncedFrom = scenes
    .map((scene) => metaOf(assetOf(scene.clip_asset_id)))
    .filter((meta) => meta.lipsync === true)
    .flatMap((meta) => [meta.motion_clip_asset_id, meta.voice_asset_id])
    .filter((id): id is string => Boolean(id) && !assets.has(String(id)));
  for (const asset of await assetsByIds([...new Set(lipsyncedFrom)])) {
    assets.set(asset.id, asset);
  }
  return assetOf;
}
