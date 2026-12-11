import { finalError, loadRunItem, loadRunScene } from "../guard.ts";
import { getVideoProvider, PREVIEW_PROVIDER } from "../providers/index.ts";
import { showsCarmen } from "../providers/composed-motion.ts";
import { textlessMotion } from "../providers/textless-motion.ts";
import { nativeLine } from "./clip-price.ts";
import { awaitClipBytes } from "./clip-poll.ts";
import { storeClip } from "./clip-store.ts";
import { submitClipJob, submitted } from "./clip-submit.ts";
import { rowsOf } from "./rows.ts";
import type { AssetRow, SceneRow, VideoRun } from "./types.ts";
import type { VideoProvider } from "../providers/types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/**
 * Animates one approved still into a clip with the configured video provider, stores the
 * MP4 in creative-video and makes it the scene's current clip. A retried run that already
 * has a provider job resumes polling instead of paying for a second generation.
 * The still comes from the scene row, not from run.input, which tenant members can write.
 */
export async function generateClip({
  db,
  run,
  provider = getVideoProvider(),
  fallbackFrom = null,
  log = console.log,
  // The worker wraps the paid submit and the save of its job id, so a stop never requeues
  // the run in between (src/inflight.ts).
  submitting = (submit) => submit(),
}: {
  db: Pick<
    SupabaseRest,
    "select" | "download" | "upload" | "sign" | "update" | "rpc"
  >;
  run: VideoRun;
  provider?: VideoProvider;
  fallbackFrom?: string | null;
  log?: (line: string) => void;
  submitting?: <T>(submit: () => Promise<T>) => Promise<T>;
}) {
  const input = run.input ?? {};
  if (!run.scene_id) {
    throw finalError("clip run: scene_id is required");
  }
  const item = await loadRunItem(db, run);
  const scene = await loadRunScene<SceneRow>(
    db,
    run,
    "id,still_asset_id,voiceover_text,visual_prompt,meta",
  );
  // A talking scene on an engine that speaks is made in one pass: the line goes in the prompt
  // and the clip carries the speech. Otherwise the clip is silent and advance_video_production
  // queues a separate lip-sync run for the scene.
  const line = nativeLine(provider, scene);
  const talking = line
    ? { line, speaker: String(scene.meta?.speaker ?? "").trim() || null }
    : null;
  const [still] = scene.still_asset_id
    ? rowsOf<Pick<AssetRow, "id" | "url">>(
        await db.select(
          "marketing_assets",
          `id=eq.${scene.still_asset_id}&tenant_id=eq.${run.tenant_id}&select=id,url`,
        ),
      )
    : [];
  if (!still?.url) {
    throw finalError("clip run: the scene has no still (is required)");
  }
  // Judged on the motion as the engine gets it (clipPrompt drops the sentences asking for text).
  const carmen = showsCarmen({
    visual_prompt: scene.visual_prompt,
    motion: textlessMotion(input.motion_prompt),
    meta: scene.meta,
  });
  const durationS = Number(input.duration_s) || 5;
  const aspect = input.aspect || "9:16";
  const estimate = provider.estimate({ durationS, talking: Boolean(talking) });

  let jobId: string | null =
    run.provider === provider.name && provider.name !== PREVIEW_PROVIDER
      ? run.provider_job_id
      : null;
  // The model a fallback within the engine ran on (an OpenRouter model it no longer serves moves
  // to the next one), saved with the job so a resumed run records it too.
  let submittedModel: string | null =
    jobId && typeof run.output?.provider_model === "string"
      ? run.output.provider_model
      : null;
  if (jobId) {
    log(`[clip] ${run.id} resumes ${provider.name} job ${jobId}`);
  } else {
    const submittedJob = await submitClipJob({
      db,
      run,
      provider,
      item,
      stillUrl: still.url,
      talking,
      carmen,
      durationS,
      aspect,
      submitting,
    });
    jobId = submittedJob.jobId;
    submittedModel = submittedJob.submittedModel;
    log(`[clip] ${run.id} submitted ${provider.name} job ${jobId}`);
  }
  try {
    const { bytes, costUsd } = await awaitClipBytes(provider, jobId, estimate);
    return await storeClip({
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
    });
  } catch (error) {
    throw submitted(error);
  }
}

/** Called once a clip run will not be retried: the scene shows as failed in the strip. */
export async function failClip({
  db,
  run,
}: {
  db: Pick<SupabaseRest, "update">;
  run: Pick<VideoRun, "scene_id" | "tenant_id">;
}) {
  if (!run.scene_id) {
    return;
  }
  await db.update(
    "marketing_video_scenes",
    `id=eq.${run.scene_id}&tenant_id=eq.${run.tenant_id}&status=eq.clip_generating`,
    { status: "failed" },
  );
}
