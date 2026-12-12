import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { signCreativeVideoPaths } from "@/components/marketing/departments/creative/videoScenesStore";
import { resolveCreativeImageUrl } from "@/components/marketing/lib/resolveCreativeImageUrl";
import {
  type PageScene,
  storyboardPageWith,
} from "../../../supabase/functions/_shared/workshop/storyboard-text.ts";
import {
  BOARD_SCENE_COLUMNS,
  storyboardScenes,
  type SceneAsset,
  type SceneRow,
  type StoryboardScene,
} from "./storyboardScenes";

/** Reads and writes behind the storyboard grid (useWorkshopScenes.ts). */

function isStoragePath(url: string | null): url is string {
  return !!url && !/^(https?:|data:|blob:)/i.test(url);
}

export async function loadScenes(
  tenantId: string,
  projectId: string,
): Promise<Array<StoryboardScene>> {
  const { data, error } = await supabase
    .from("marketing_video_scenes")
    .select(BOARD_SCENE_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("item_id", projectId)
    .order("position");
  if (error) {
    throw error;
  }
  const rows = (data ?? []) as Array<SceneRow>;
  const ids = [
    ...new Set(
      rows
        .flatMap((row) => [row.still_asset_id, row.clip_asset_id])
        .filter((id): id is string => !!id),
    ),
  ];
  const assets = new Map<string, SceneAsset>();
  if (ids.length > 0) {
    const { data: found, error: assetError } = await supabase
      .from("marketing_assets")
      .select("id,url")
      .eq("tenant_id", tenantId)
      .in("id", ids);
    if (assetError) {
      throw assetError;
    }
    const list = (found ?? []) as Array<SceneAsset>;
    // Clips live in the private creative-video bucket as paths; pictures are mostly links, and
    // the user's own uploads are links to the private entity-attachments bucket.
    const paths = [...new Set(list.map((a) => a.url).filter(isStoragePath))];
    const signed =
      paths.length > 0
        ? await signCreativeVideoPaths(paths).catch(
            () => ({}) as Record<string, string>,
          )
        : {};
    for (const asset of list) {
      assets.set(asset.id, {
        id: asset.id,
        url: isStoragePath(asset.url)
          ? (signed[asset.url] ?? null)
          : await resolveCreativeImageUrl(asset.url),
      });
    }
  }
  return storyboardScenes(rows, assets);
}

/**
 * The storyboard page on the board lists the scenes as written: after an edit it shows the new
 * texts too, as after Carmen's change (workshop_update_scene). Cosmetic: the scene is saved.
 */
export async function refreshStoryboardPage(
  tenantId: string,
  projectId: string,
  scene: PageScene,
  edit: boolean,
) {
  try {
    const { data } = await supabase
      .from("workshop_artifacts")
      .select("id, meta")
      .eq("tenant_id", tenantId)
      .eq("item_id", projectId)
      .eq("kind", "storyboard")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const meta = data ? storyboardPageWith(data.meta, scene, edit) : null;
    if (!data || !meta) {
      return;
    }
    await supabase
      .from("workshop_artifacts")
      .update({ meta: meta as Json })
      .eq("id", data.id)
      .eq("tenant_id", tenantId);
  } catch {
    // The page catches up with the next storyboard; the scene itself is saved.
  }
}
