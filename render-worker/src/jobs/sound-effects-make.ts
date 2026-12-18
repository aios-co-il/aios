/**
 * Making one sound effect of a film's set: ElevenLabs makes it (the run is charged), its price is
 * recorded on the run at once, then it is stored and recorded as a marketing_assets row so a
 * later render reuses it (sound-effects.ts decides which effects to make).
 */
import { assertTenantPath, safeSegment } from "../guard.ts";
import {
  SOUND_EFFECT_MODEL,
  generateSoundEffect,
} from "../providers/elevenlabsSound.ts";
import {
  SOUND_EFFECTS,
  SOUND_EFFECTS_VERSION,
  soundEffectsCostUsd,
  soundEffectsError,
} from "./sound-effects-catalog.ts";
import type { RunItem, VideoRun } from "./types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

const BUCKET = "creative-video";

/**
 * Makes the effect `name` and stores it under the item's folder. `made` says the provider
 * charged for it, `path` where it is stored, and `error` why the run stops making effects (a
 * provider refusal, or a made effect that could not be stored and is never paid for twice).
 */
export async function makeSoundEffect({
  db,
  run,
  item,
  name,
  apiKey,
  generate,
  log,
}: {
  db: Pick<SupabaseRest, "update" | "insert" | "upload">;
  run: VideoRun;
  item: Pick<RunItem, "folder">;
  name: string;
  apiKey: string;
  generate: typeof generateSoundEffect;
  log: (line: string) => void;
}): Promise<{ made: boolean; path?: string; error?: string }> {
  const effect = SOUND_EFFECTS[name];
  let bytes: Uint8Array;
  try {
    bytes = await generate({
      apiKey,
      text: effect.text,
      durationS: effect.durationS,
      promptInfluence: effect.promptInfluence,
    });
  } catch (failure) {
    // The same key and plan refuse the next effect too: stop at the first failure.
    log(
      `[render] ${run.id} sound effect ${name} failed: ${failure instanceof Error ? failure.message : failure}`,
    );
    return { made: false, error: soundEffectsError(failure) };
  }
  // The provider charged: the price stays on the run even if storing fails below.
  run.output = {
    ...(run.output ?? {}),
    sound_effects_cost_usd: {
      ...(run.output?.sound_effects_cost_usd ?? {}),
      [name]: soundEffectsCostUsd([name]),
    },
  };
  const path = assertTenantPath(
    run.tenant_id,
    `${item.folder}/sound-effects/${name}-${safeSegment(run.id)}.mp3`,
  );
  // Stored once the upload succeeds, even if recording it on the run fails below.
  let stored: string | undefined;
  try {
    await db.upload(BUCKET, path, bytes, "audio/mpeg");
    stored = path;
    run.output = {
      ...(run.output ?? {}),
      sound_effects: { ...(run.output?.sound_effects ?? {}), [name]: path },
    };
    await db.update("marketing_runs", `id=eq.${run.id}`, {
      output: run.output,
    });
  } catch (failure) {
    return {
      made: true,
      path: stored,
      error: `אפקט הסאונד נוצר אך לא נשמר (${failure instanceof Error ? failure.message : failure}); לא נוצר שוב כדי לא לשלם פעמיים`,
    };
  }
  try {
    await db.insert("marketing_assets", {
      tenant_id: run.tenant_id,
      item_id: run.item_id,
      run_id: run.id,
      stage_id: run.stage_id,
      type: "sound_effect",
      url: path,
      meta: {
        bucket: BUCKET,
        path,
        effect: name,
        kind: effect.kind,
        version: SOUND_EFFECTS_VERSION,
        provider: "elevenlabs",
        model: SOUND_EFFECT_MODEL(),
        prompt: effect.text,
        duration_s: effect.durationS,
        cost_usd: soundEffectsCostUsd([name]),
      },
    });
  } catch (failure) {
    // The run output still holds the path; only a later render cannot reuse it.
    log(
      `[render] ${run.id} sound effect ${name} not recorded: ${failure instanceof Error ? failure.message : failure}`,
    );
  }
  return { made: true, path };
}
