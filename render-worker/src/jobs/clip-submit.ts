import { assertTenantPath, finalError, safeSegment } from "../guard.ts";
import { readMedia } from "../media-source.ts";
import { clipPrompt, talkingPrompt } from "../providers/index.ts";
import { clipNegativePrompt } from "../providers/composed-motion.ts";
import { BUCKET } from "./media-file.ts";
import { publicStill } from "./still-image.ts";
import type { RunItem, VideoRun } from "./types.ts";
import type { VideoProvider } from "../providers/types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/**
 * Marks an error raised once the provider holds a job: that job may be charged, so the run
 * must not switch to another engine and pay twice.
 */
export function submitted(error: unknown) {
  const tagged = error instanceof Error ? error : new Error(String(error));
  return Object.assign(tagged, { submitted: true });
}

/**
 * Sends the still to the provider and saves the job id on the run, inside `submitting` so a
 * stop never requeues the run in between. Returns the job id and the model it ran on.
 */
export async function submitClipJob({
  db,
  run,
  provider,
  item,
  stillUrl,
  talking,
  carmen,
  durationS,
  aspect,
  submitting,
}: {
  db: Pick<SupabaseRest, "download" | "upload" | "sign" | "update">;
  run: VideoRun;
  provider: VideoProvider;
  item: RunItem;
  stillUrl: string;
  talking: { line: string; speaker: string | null } | null;
  carmen: boolean;
  durationS: number;
  aspect: string;
  submitting: <T>(submit: () => Promise<T>) => Promise<T>;
}) {
  const input = run.input ?? {};
  let submittedModel: string | null = null;
  // A creative-video path, the user's own upload (workshop_edit_from_assets) or a media link.
  const imageBytes = await readMedia(db, run.tenant_id, stillUrl, BUCKET);
  let imageUrl: string | null = null;
  if (provider.needsPublicImage) {
    // Stored stills can be expiring signed links; hand the provider a fresh one of a copy,
    // labelled with its real type (a WebP becomes a PNG).
    const copy = await publicStill(imageBytes);
    const source = assertTenantPath(
      run.tenant_id,
      `${item.folder}/${safeSegment(run.scene_id)}/still-source-${safeSegment(run.id)}.${copy.ext}`,
    );
    await db.upload(BUCKET, source, copy.bytes, copy.contentType);
    imageUrl = await db.sign(BUCKET, source, 3600);
  }
  const jobId = await submitting(async () => {
    const { jobId: submittedId, model } = await provider.submit({
      imageBytes,
      imageUrl,
      prompt: talking
        ? talkingPrompt(input.motion_prompt, talking, carmen)
        : clipPrompt(input.motion_prompt, carmen),
      negativePrompt: clipNegativePrompt(carmen),
      durationS,
      aspect,
      generateAudio: Boolean(talking) || input.generate_audio === true,
      talking: Boolean(talking),
    });
    try {
      await db.update("marketing_runs", `id=eq.${run.id}`, {
        provider: provider.name,
        provider_job_id: submittedId,
        ...(model
          ? { output: { ...(run.output ?? {}), provider_model: model } }
          : {}),
      });
    } catch (error) {
      // The provider already accepted (and charges for) the job: never submit it again.
      throw submitted(
        finalError(
          `${provider.name} job ${submittedId} was submitted but could not be saved (${error instanceof Error ? error.message : error}); not retried to avoid paying again`,
        ),
      );
    }
    submittedModel = model ?? null;
    return submittedId;
  });
  return { jobId, submittedModel };
}
