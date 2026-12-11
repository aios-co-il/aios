import type { Db } from "../db.ts";
import { asRecord } from "../record.ts";
import type { loadScenes } from "../scene-helpers.ts";
import type { SceneRow } from "../scene-update.ts";

type BoardScene = Awaited<ReturnType<typeof loadScenes>>[number];

/** The scene asked for: by id, else by its number on the board (1 = first). */
export function findScene(
  scenes: Array<BoardScene>,
  args: Record<string, unknown>,
) {
  const id = String(args.scene_id ?? "").trim();
  if (id) {
    const index = scenes.findIndex((scene) => String(scene.id) === id);
    return index >= 0 ? { scene: scenes[index], number: index + 1 } : null;
  }
  const number = Math.round(Number(args.scene_number));
  return Number.isInteger(number) && number >= 1 && number <= scenes.length
    ? { scene: scenes[number - 1], number }
    : null;
}

/** The scene's still is a picture the user uploaded (workshop_edit_from_assets attaches it so). */
export async function isOwnPicture(
  supabase: Db,
  tenantId: string,
  scene: SceneRow,
) {
  if (!scene.still_asset_id) {
    return false;
  }
  const { data } = await supabase
    .from("marketing_assets")
    .select("id, meta")
    .eq("id", scene.still_asset_id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return asRecord(data?.meta).source === "user_asset";
}
