/**
 * Trailer sound design for a film: a gentle transition sound at each scene cut, a different one
 * each time (a set of six; compose/transition-sounds.ts picks which plays where), and a soft
 * low impact on the opening title and on the end card. Each effect of the set is made once per
 * film with ElevenLabs sound effects (the tenant's key), stored in the creative-video bucket and
 * recorded as a marketing_assets row of type sound_effect named after it (meta.effect), so a
 * later render of the same film reuses it. They are paid for only in the render of a production
 * whose approved quote priced the set (workshop_produce_video), and never past that quote: a
 * production quoted for less (an older, smaller set) makes only what its quote covers. Any other
 * render (the studio button, video_director) is free and only reuses stored effects. Within one
 * render run each effect is paid at most once: its path and price are recorded on the run as
 * soon as it is made, so a retry reuses it and still reports what the run paid, and a failure
 * after the provider charged is never retried. Without a working key, or when a call fails, the
 * film is rendered with the effects it has (none, or version 1's whoosh and impact) and the
 * run's output says why.
 */
import { generateSoundEffect } from "../providers/elevenlabsSound.ts";
import {
  SOUND_EFFECTS,
  SOUND_EFFECT_NAMES as NAMES,
  soundEffectsCostUsd,
  soundEffectsError,
} from "./sound-effects-catalog.ts";
import { makeSoundEffect } from "./sound-effects-make.ts";
import { storedSoundEffects, withLegacy } from "./sound-effects-stored.ts";
import type { RunItem, VideoRun } from "./types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

export { SOUND_EFFECTS, soundEffectsCostUsd, soundEffectsError };

/** Why a free render has no effects to reuse. */
export const NOT_IN_PRODUCTION =
  "אפקטי הסאונד נוצרים רק בהפקה (workshop_produce_video); הרכבה בלבד לא משלמת עליהם";

/** Why a production's render made only part of the set. */
export const OVER_QUOTE =
  "הצעת המחיר של ההפקה כיסתה רק חלק מאפקטי הסאונד; השאר לא נוצרו כדי לא לחרוג ממנה";

/** USD in ten-thousandths, the precision effect prices are recorded at. */
const tenThousandths = (usd: unknown) => Math.round((Number(usd) || 0) * 10000);

/**
 * What this run paid for its effects, across its attempts (output.sound_effects_cost_usd),
 * including an earlier attempt's version 1 whoosh.
 */
const paidByRun = (run: Pick<VideoRun, "output">) =>
  Object.values<unknown>(
    run.output?.sound_effects_cost_usd ?? {},
  ).reduce<number>((sum, usd) => sum + tenThousandths(usd), 0) / 10000;

/**
 * The film's effects as storage paths by effect name (any may be missing), what this run paid
 * for them (including an earlier attempt of the same run), and the reason when some of the set
 * are missing. Missing effects are made only in a production's render, `quotedUsd` being what
 * its approved quote priced them at (0 for a free render): each one only while what the run
 * paid, with it, stays within the quote. A film made before the set keeps version 1's whoosh
 * and impact for a kind the set has nothing of.
 */
export async function filmSoundEffects({
  db,
  run,
  item,
  resolveKey = async () => null,
  generate = generateSoundEffect,
  quotedUsd = 0,
  log = console.log,
}: {
  db: Pick<SupabaseRest, "select" | "update" | "insert" | "upload">;
  run: VideoRun;
  item: Pick<RunItem, "folder">;
  resolveKey?: () => Promise<string | null | undefined>;
  generate?: typeof generateSoundEffect;
  quotedUsd?: number;
  log?: (line: string) => void;
}): Promise<FilmEffects> {
  const { paths, legacy } = await storedSoundEffects(db, run);
  const done = (error: string | null) => ({
    paths: withLegacy(paths, legacy),
    costUsd: paidByRun(run),
    error,
  });
  // An earlier attempt of this run already stored some: never pay for them twice.
  const earlier = run.output?.sound_effects ?? {};
  for (const name of NAMES) {
    const stored = earlier[name];
    if (!paths[name] && typeof stored === "string") {
      paths[name] = stored;
    }
  }
  let missing = NAMES.filter((name) => !paths[name]);
  if (missing.length === 0) {
    return done(null);
  }
  // A failure after the provider charged (or a refusal) is final for the run.
  if (run.output?.sound_effects_error) {
    return done(run.output.sound_effects_error);
  }
  if (!(Number(quotedUsd) > 0)) {
    return done(NOT_IN_PRODUCTION);
  }
  const apiKey = await resolveKey().catch(() => null);
  if (!apiKey) {
    return done("אין מפתח ElevenLabs לאפקטי סאונד");
  }
  const made: Array<string> = [];
  let error: string | null = null;
  let overQuote = false;
  for (const name of missing) {
    // Never past the approved quote: what the run paid (every attempt) and this one.
    if (
      tenThousandths(paidByRun(run)) +
        tenThousandths(soundEffectsCostUsd([name])) >
      tenThousandths(quotedUsd)
    ) {
      overQuote = true;
      continue;
    }
    const result = await makeSoundEffect({
      db,
      run,
      item,
      name,
      apiKey,
      generate,
      log,
    });
    if (result.made) {
      made.push(name);
    }
    if (result.path) {
      paths[name] = result.path;
    }
    if (result.error) {
      error = result.error;
      break;
    }
  }
  if (error) {
    run.output = { ...(run.output ?? {}), sound_effects_error: error };
    await db
      .update("marketing_runs", `id=eq.${run.id}`, { output: run.output })
      .catch(() => {});
  }
  missing = NAMES.filter((name) => !paths[name]);
  if (made.length) {
    log(`[render] ${run.id} sound effects: ${made.join(", ")}`);
  }
  if (overQuote && !error) {
    log(
      `[render] ${run.id} sound effects past the quote: ${missing.join(", ")}`,
    );
  }
  return done(missing.length ? error || (overQuote ? OVER_QUOTE : null) : null);
}

/** The film's effects by name, what this run paid for them, and why some are missing. */
export interface FilmEffects {
  paths: Record<string, string>;
  costUsd: number;
  error: string | null;
}
