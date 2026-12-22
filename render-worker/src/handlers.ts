// One handler per marketing_runs kind the worker claims.
import { runClip } from "./clip-handler.ts";
import { failClip } from "./jobs/clip.ts";
import { generateLipsync } from "./jobs/lipsync.ts";
import { renderFilm } from "./jobs/render.ts";
import { runReportShot } from "./report-shot/handler.ts";
import { analyzeReference } from "./jobs/referenceAnalysis.ts";
import { generateMusic, generateVoice } from "./jobs/sound.ts";
import type { VideoRun } from "./jobs/types.ts";
import type { SupabaseRest } from "./supabaseRest.ts";
import { openRouterKey, resolveKeys, resolveMediaKeys } from "./tenant-keys.ts";

export const HANDLERS: Record<string, Handler> = {
  reference_analysis: {
    run: async (ctx) =>
      analyzeReference({
        ...ctx,
        keys: await resolveKeys(ctx.db, ctx.run.tenant_id),
      }),
  },
  clip: {
    run: runClip,
    onFailed: failClip,
  },
  voice: {
    run: async (ctx) => {
      const keys = await resolveMediaKeys(ctx.db, ctx.run.tenant_id);
      return generateVoice({
        ...ctx,
        apiKey: keys.elevenLabsKey,
        googleKey: keys.googleKey,
        // ElevenLabs through OpenRouter, read from Vault only when the direct key cannot narrate.
        resolveOpenRouterKey: () => openRouterKey(ctx.db, ctx.run.tenant_id),
      });
    },
  },
  music: {
    run: async (ctx) =>
      generateMusic({
        ...ctx,
        apiKey: (await resolveMediaKeys(ctx.db, ctx.run.tenant_id))
          .elevenLabsKey,
      }),
  },
  lipsync: {
    run: async (ctx) => {
      const keys = await resolveMediaKeys(ctx.db, ctx.run.tenant_id);
      // HeyGen Avatar IV and the Veo fallback run on the tenant's OpenRouter key, read from Vault.
      keys.openRouterKey = await openRouterKey(ctx.db, ctx.run.tenant_id).catch(
        () => null,
      );
      return generateLipsync({ ...ctx, keys });
    },
  },
  report_shot: { run: (ctx) => runReportShot(ctx) },
  render: {
    run: (ctx) =>
      renderFilm({
        ...ctx,
        // Trailer sound effects are made with the tenant's ElevenLabs key, read only when needed.
        resolveElevenLabsKey: async () =>
          (await resolveMediaKeys(ctx.db, ctx.run.tenant_id)).elevenLabsKey,
      }),
  },
};

/** What a handler gets for one claimed run. */
export interface JobContext {
  db: SupabaseRest;
  run: VideoRun;
  /** Wraps a paid submit and the save of its job id (inflight.ts). */
  submitting: <T>(submit: () => Promise<T>) => Promise<T>;
}

/** What a finished job records on its run. */
export interface JobResult {
  output?: Record<string, unknown>;
  costUsd?: number | null;
  tokensIn?: number;
  tokensOut?: number;
  credits?: number | null;
  provider?: string | null;
}

/** Runs one kind of job; onFailed records a final failure on the job's own rows. */
export interface Handler {
  run: (ctx: JobContext) => Promise<JobResult>;
  onFailed?: (ctx: { db: SupabaseRest; run: VideoRun }) => Promise<unknown>;
}
