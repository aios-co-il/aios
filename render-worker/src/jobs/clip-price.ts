import { speaksInChosenVoice, talkingLine } from "../narration.ts";
import { loadRunScene } from "../guard.ts";
import type { SceneRow, VideoRun } from "./types.ts";
import type { VideoProvider } from "../providers/types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/**
 * The line an engine says in the clip itself: a talking scene on an engine that speaks (Veo 3.1,
 * Seedance 2.5). A line in the chosen voice is never spoken by the engine (its voice would not be
 * the chosen one); LIPSYNC_NATIVE=0 turns this off.
 */
export function nativeLine(
  provider: Pick<VideoProvider, "nativeSpeech">,
  scene: SceneRow,
) {
  return provider.nativeSpeech &&
    process.env.LIPSYNC_NATIVE !== "0" &&
    !speaksInChosenVoice(scene)
    ? talkingLine(scene)
    : "";
}

/**
 * Whether a replacement engine stays within the price approved for the chosen one, for this
 * scene: each is priced as it would make it, so a talking clip on an engine that speaks costs
 * its talking price. The scene is read for the run's tenant.
 */
export async function withinApprovedPrice({
  db,
  run,
  approved,
  replacement,
}: {
  db: Pick<SupabaseRest, "select">;
  run: VideoRun;
  approved: VideoProvider;
  replacement: VideoProvider;
}) {
  const scene = await loadRunScene<SceneRow>(db, run, "id,voiceover_text,meta");
  const durationS = Number(run.input?.duration_s) || 5;
  /** Prices the clip on this engine, as it would make it. */
  function price(provider: VideoProvider) {
    return provider.estimate({
      durationS,
      talking: Boolean(nativeLine(provider, scene)),
    }).usd;
  }
  return price(replacement) <= price(approved) + 0.005;
}
