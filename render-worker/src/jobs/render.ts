import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assembleFilm } from "../compose/assemble.ts";
import { ctaLines, endCardSeconds, hasEndCard } from "../compose/end-card.ts";
import { assembleWithRemotion } from "../compose/remotion.ts";
import { buildTimeline } from "../compose/timeline.ts";
import { finalError, loadRunItem } from "../guard.ts";
import { loadEffectFiles } from "./film-effects.ts";
import { loadLogo, localizeSources } from "./film-files.ts";
import { loadFilmSettings } from "./film-settings.ts";
import { loadFilmSources } from "./film-sources.ts";
import { storeFilm } from "./film-store.ts";
import type { VideoRun } from "./types.ts";
import { filmSoundEffects } from "./sound-effects.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/** Builds the finished MP4 from each scene's current clip, its voiceover and the music bed. */
export async function renderFilm({
  db,
  run,
  resolveElevenLabsKey = async () => null,
  makeEffects = filmSoundEffects,
  log = console.log,
}: {
  db: Pick<
    SupabaseRest,
    "select" | "download" | "upload" | "insert" | "update"
  >;
  run: VideoRun;
  resolveElevenLabsKey?: () => Promise<string | null | undefined>;
  makeEffects?: typeof filmSoundEffects;
  log?: (line: string) => void;
}) {
  const item = await loadRunItem(db, run);
  const sources = await loadFilmSources(db, run);
  if (!sources.scenes.length) {
    throw finalError("render: no approved clips");
  }
  const dir = await mkdtemp(join(tmpdir(), "promo-"));
  try {
    const step = { db, run, dir, log };
    const { local, musicPath, narrationPath } = await localizeSources(
      step,
      sources,
    );
    const remotion = process.env.REMOTION_DISABLE !== "1";
    const settings = await loadFilmSettings(db, run);
    // Both edits close on the brand's end card (Remotion's card, or the ffmpeg one).
    const brand = settings.brand;
    // Trailer sound design: the set is made once per film, in the production's own render and
    // within its quote; a free render only reuses stored effects. Without them the film renders
    // as before.
    const effects = settings.soundDesign
      ? await makeEffects({
          db,
          run,
          item,
          resolveKey: resolveElevenLabsKey,
          quotedUsd: settings.effectsQuotedUsd,
          log,
        }).catch((error) => ({
          paths: {},
          costUsd: 0,
          error: `יצירת אפקטי הסאונד נכשלה: ${String(error?.message ?? error).slice(0, 120)}`,
        }))
      : null;
    const effectFiles = await loadEffectFiles(step, effects?.paths);
    const logoPath = await loadLogo(step, brand);
    const timeline = buildTimeline(local, {
      aspect: run.input?.aspect || "9:16",
      musicPath,
      narrationPath,
      narrationAlignment: sources.narrationAlignment,
      brand: brand ? { ...brand, logoPath } : null,
      effects: effectFiles,
      // A trailer brief gets the trailer mix, also when its effects could not be made.
      soundDesign: settings.soundDesign,
      captionStyle: settings.captionStyle,
      brandName: settings.brandName,
      keepDesign: settings.keepDesign,
      titleStyle: settings.titleStyle,
      titleSize: settings.titleSize,
      titleEmphasis: settings.titleEmphasis,
      font: settings.font,
      sceneOverlay: settings.sceneOverlay,
      endCardStyle: settings.endCardStyle,
      endCardBackground: settings.endCardBackground,
      endCardGlass: settings.endCardGlass,
    });
    const output = join(dir, "film.mp4");
    let durationS = timeline.totalS;
    if (!remotion) {
      await assembleFilm(timeline, output);
      // The ffmpeg edit closes on the end card after the scenes.
      if (hasEndCard(timeline.brand)) {
        durationS += endCardSeconds(ctaLines(timeline.brand.ctaText));
      }
    } else {
      durationS =
        (await assembleWithRemotion(timeline, output, dir)).durationS ||
        durationS;
    }
    const path = await storeFilm({
      db,
      run,
      item,
      output,
      durationS,
      timeline,
    });
    log(`[render] ${run.id} stored ${path}`);
    return {
      output: {
        path,
        duration_s: durationS,
        scene_count: timeline.scenes.length,
        ...(effects
          ? {
              sound_effects: { ...effects.paths },
              // The production report tells the user once that effects are missing: in the
              // production's render, any of the set it could not make (also when version 1's
              // whoosh or impact stands in); in a free render, a kind the film has nothing of.
              sound_effects_error:
                (settings.effectsQuotedUsd > 0 && effects.error) ||
                (effectFiles.transitionPaths.length && effectFiles.impactPath
                  ? null
                  : effects.error || "אפקטי הסאונד לא נטענו"),
            }
          : {}),
      },
      provider: process.env.REMOTION_DISABLE === "1" ? "compose" : "remotion",
      credits: 0,
      // What this run paid ElevenLabs for the film's sound effects, across its attempts
      // (effects stored by another run cost nothing). Only a production's render pays.
      costUsd: effects?.costUsd ?? 0,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
