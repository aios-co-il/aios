import { assertTenantPath, safeSegment } from "../guard.ts";
import { clipModel } from "../providers/index.ts";
import { BUCKET } from "./media-file.ts";
import { rowsOf } from "./rows.ts";
import type { AssetRow, RunItem, VideoRun } from "./types.ts";
import type { Estimate, VideoProvider } from "../providers/types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/**
 * Stores the finished clip in creative-video, makes it the scene's current clip and returns
 * the run's output, cost and credits.
 */
export async function storeClip({
  db,
  run,
  provider,
  jobId,
  item,
  still,
  bytes,
  costUsd,
  durationS,
  aspect,
  estimate,
  fallbackFrom,
  talking,
  submittedModel,
  log,
}: {
  db: Pick<SupabaseRest, "select" | "upload" | "rpc">;
  run: VideoRun;
  provider: VideoProvider;
  jobId: string;
  item: RunItem;
  still: Pick<AssetRow, "id">;
  bytes: Uint8Array;
  costUsd: number;
  durationS: number;
  aspect: string;
  estimate: Estimate;
  fallbackFrom: string | null;
  talking: { line: string; speaker: string | null } | null;
  submittedModel: string | null;
  log: (line: string) => void;
}) {
  const path = await clipPath(db, run, item.folder);
  const model = submittedModel ?? clipModel(provider, Boolean(talking));
  await db.upload(BUCKET, path, bytes, "video/mp4");
  await db.rpc("attach_video_scene_asset", {
    p_scene_id: run.scene_id,
    p_kind: "clip",
    p_url: path,
    p_meta: {
      bucket: BUCKET,
      path,
      provider: provider.name,
      model,
      provider_job_id: jobId,
      duration_s: durationS,
      aspect,
      source_still_asset_id: still.id,
      generation_cost: { usd: costUsd, credits: estimate.credits },
      ...(fallbackFrom ? { fallback_from: fallbackFrom } : {}),
      // The clip speaks the scene's line itself; no lip-sync pass is needed.
      ...(talking
        ? {
            lipsync: true,
            native_speech: true,
            dialogue: talking.line,
            speaker: talking.speaker,
          }
        : {}),
    },
    p_run_id: run.id,
  });
  log(`[clip] ${run.id} stored ${path}`);
  return {
    output: {
      path,
      provider: provider.name,
      model,
      job_id: jobId,
      ...(talking ? { lipsync: true } : {}),
      ...(fallbackFrom ? { fallback_from: fallbackFrom } : {}),
    },
    costUsd,
    credits: estimate.credits,
    provider: provider.name,
  };
}

/** <item folder>/<scene>/clip-v<n>.mp4, n = the next clip version of the scene. */
export async function clipPath(
  db: Pick<SupabaseRest, "select">,
  run: Pick<VideoRun, "item_id" | "scene_id" | "tenant_id">,
  folder: string,
) {
  const rows = rowsOf<{ id: string }>(
    await db.select(
      "marketing_assets",
      `item_id=eq.${run.item_id}&type=eq.video_clip&meta->>scene_id=eq.${run.scene_id}&select=id`,
    ),
  );
  const version = rows.length + 1;
  return assertTenantPath(
    run.tenant_id,
    `${folder}/${safeSegment(run.scene_id)}/clip-v${version}.mp4`,
  );
}
