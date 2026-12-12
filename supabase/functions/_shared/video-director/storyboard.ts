import type { DbClient } from "../supabase-clients.ts";
import { type DirectorProject, rowsOf } from "./project.ts";

/** get_video_storyboard: scenes, clip counts, latest music and render of a project. */
export async function readStoryboard(
  supabase: DbClient,
  tenantId: string,
  itemId: string,
  project: DirectorProject,
) {
  const scenes = await supabase
    .from("marketing_video_scenes")
    .select(
      "id, position, title, status, duration_s, overlay_text, voiceover_text, clip_asset_id, voice_asset_id",
    )
    .eq("item_id", itemId)
    .eq("tenant_id", tenantId)
    .order("position");

  if (scenes.error) {
    return { error: scenes.error.message };
  }

  const music = await supabase
    .from("marketing_assets")
    .select("id, url, created_at")
    .eq("item_id", itemId)
    .eq("tenant_id", tenantId)
    .eq("type", "music")
    .order("created_at", { ascending: false })
    .limit(1);

  if (music.error) {
    return { error: music.error.message };
  }

  const render = await supabase
    .from("marketing_runs")
    .select("id, status, error, output, created_at")
    .eq("item_id", itemId)
    .eq("tenant_id", tenantId)
    .eq("kind", "render")
    .order("created_at", { ascending: false })
    .limit(1);

  if (render.error) {
    return { error: render.error.message };
  }

  const sceneRows = rowsOf(scenes.data) as Array<{ status?: string }>;

  return {
    item_id: project.id,
    title: project.title,
    client_id: project.client_id,
    stage_id: project.current_stage_id,
    scene_engine: project.payload?.video?.scene_engine ?? "mock",
    sound_engine: project.payload?.video?.sound_engine ?? "elevenlabs",
    clip_count: sceneRows.filter((scene) => !!scene.clip_asset_id).length,
    approved_count: sceneRows.filter(
      (scene) => scene.status === "clip_approved",
    ).length,
    scenes: sceneRows,
    music: rowsOf(music.data)[0] ?? null,
    latest_render: rowsOf(render.data)[0] ?? null,
  };
}
