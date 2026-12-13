/**
 * workshop_edit_from_assets: the video editor's tool. Builds the film's scenes from the videos
 * and pictures the user uploaded to the project, attaches each one to its scene, and leaves the
 * project ready for workshop_produce_video. Free: nothing is generated here.
 */

import { type AssetView } from "./assets.ts";
import { pickMaterials, planEditScenes } from "./edit-plan.ts";
import { PRODUCTION_LOCKED, productionLockError } from "./production.ts";
import { publicUrlOf } from "./project-io.ts";
import { asRecord } from "./record.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

export interface EditHelpers {
  loadAssets: (itemId: string) => Promise<Array<AssetView>>;
  loadScenes: (itemId: string) => Promise<Array<Record<string, any>>>;
  /** Why the old scenes may not be replaced (they hold paid stills or clips), or null. */
  replaceRefusal: (
    old: Array<Record<string, any>>,
  ) => Promise<{ error: string } | null>;
}

/** Saves the scenes and attaches each material; returns the saved rows or an error. */
export async function buildEditScenes(
  supabase: Db,
  tenantId: string,
  itemId: string,
  args: Record<string, unknown>,
  helpers: EditHelpers,
) {
  const materials = pickMaterials(
    await helpers.loadAssets(itemId),
    args.asset_ids,
  );
  if (materials.length === 0) {
    return {
      error:
        "אין בפרויקט סרטונים או תמונות לעריכה. בקשי מהמשתמש להעלות אותם בלשונית הנכסים או לגרור לצ׳אט.",
    };
  }
  const old = await helpers.loadScenes(itemId);
  if (old.length > 0 && args.replace !== true) {
    return { error: "כבר יש סטוריבורד. replace=true יחליף אותו." };
  }
  const keepsPaid = await helpers.replaceRefusal(old);
  if (keepsPaid) {
    return keepsPaid;
  }
  const plan = planEditScenes(materials, args);
  const saved = await supabase.rpc("save_video_storyboard", {
    p_item_id: itemId,
    p_scenes: plan.map((scene) => scene.row),
  });
  if (saved.error) {
    return productionLockError(saved.error)
      ? { ...PRODUCTION_LOCKED }
      : { error: saved.error.message };
  }
  if (old.length > 0) {
    const removed = await supabase
      .from("marketing_video_scenes")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("item_id", itemId)
      .in(
        "id",
        old.map((scene) => scene.id),
      );
    if (removed.error) {
      return { error: removed.error.message };
    }
  }
  // A talking picture speaks in the project's chosen voice, never the engine's: the clip job
  // leaves its clip silent and the lip-sync pass makes the user's own picture say the line.
  // A skin switch is kept in meta too (save_video_storyboard keeps only its own keys).
  const savedMeta = new Map(
    (Array.isArray(saved.data) ? saved.data : []).map(
      (row: Record<string, unknown>) => [String(row.id), asRecord(row.meta)],
    ),
  );
  for (const scene of plan.filter(
    (entry) => entry.talking || entry.skinSwitch !== null,
  )) {
    const meta = {
      ...(savedMeta.get(scene.row.id) ??
        (scene.talking
          ? {
              lipsync: true,
              speaker: scene.row.speaker ?? "",
              dialogue: scene.row.dialogue ?? "",
            }
          : {})),
      ...(scene.talking ? { chosen_voice: true } : {}),
      ...(scene.skinSwitch !== null ? { skin_switch: scene.skinSwitch } : {}),
    };
    const marked = await supabase
      .from("marketing_video_scenes")
      .update({ meta })
      .eq("id", scene.row.id)
      .eq("tenant_id", tenantId)
      .eq("item_id", itemId);
    if (marked.error) {
      return { error: marked.error.message };
    }
  }
  const failed: Array<string> = [];
  // The upload's own address in the private bucket, as the assets tab keeps it: it never expires.
  // The worker reads it with its own key (render-worker/src/guard.ts readMedia) and the board
  // signs it to show it.
  const addressOf = publicUrlOf(supabase);
  for (const scene of plan) {
    const link = scene.storagePath ? addressOf(scene.storagePath) : scene.url;
    const attached = link
      ? await supabase.rpc("attach_video_scene_asset", {
          p_scene_id: scene.row.id,
          p_kind: scene.kind,
          p_url: link,
          p_meta: { source: "user_asset", asset_id: scene.assetId },
        })
      : { error: { message: "no link" } };
    if (attached.error) {
      failed.push(scene.row.title);
    }
  }
  return { rows: plan.map((scene) => scene.row), plan, failed };
}
