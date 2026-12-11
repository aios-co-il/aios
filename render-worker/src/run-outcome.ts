// What happens after a run ends: its outcome is saved and the project's production moves on.
import type { VideoRun } from "./jobs/types.ts";
import type { SupabaseRest } from "./supabaseRest.ts";

const PRODUCTION_KINDS = new Set([
  "clip",
  "voice",
  "music",
  "lipsync",
  "render",
]);

/**
 * One-click production: after each clip, voice, music or render job the project's
 * production moves on (queues the assembly once nothing is in flight, then finishes).
 */
export async function advanceProduction(db: SupabaseRest, run: VideoRun) {
  if (!PRODUCTION_KINDS.has(run.kind) || !run.item_id) {
    return;
  }
  try {
    const state = await db.rpc("advance_video_production", {
      p_item_id: run.item_id,
    });
    if (state && state !== "idle") {
      console.log(`[worker] production ${run.item_id}: ${state}`);
    }
  } catch (error) {
    console.error(
      `[worker] production ${run.item_id} advance failed`,
      error instanceof Error ? error.message : error,
    );
  }
}

/** Records how the run ended, with the time it finished. */
export async function finish(db: SupabaseRest, run: VideoRun, patch: object) {
  await db.update("marketing_runs", `id=eq.${run.id}`, {
    finished_at: new Date().toISOString(),
    ...patch,
  });
}
