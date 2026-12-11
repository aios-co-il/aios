import { probe } from "../ffmpeg.ts";
import { effectsGraph } from "./effects-mix.ts";
import { ctaLines, endCardSeconds, hasEndCard } from "./end-card.ts";
import { bedVolume, effectsVolume, musicBedFilters } from "./ffmpeg-bed.ts";
import { ffmpeg } from "./ffmpeg-run.ts";
import type { Span, Timeline } from "./types.ts";

/**
 * Lays the narration, the music bed and the sound effects under the joined picture and writes
 * the film to outputPath. `sounds` maps each cut sound's file to its cue name.
 */
export async function mixFilm(
  timeline: Timeline,
  picture: string,
  outputPath: string,
  {
    scenesS,
    spans,
    cues,
    sounds,
  }: {
    scenesS: number;
    spans: Array<Span>;
    cues: Array<{ name: string; atS: number }>;
    sounds: Map<string, string>;
  },
) {
  const brand = timeline.brand;
  const filmS =
    scenesS + (hasEndCard(brand) ? endCardSeconds(ctaLines(brand.ctaText)) : 0);
  const duration = filmS.toFixed(3);
  const inputs = ["-i", picture];
  const filters: Array<string> = [];
  const beds: Array<string> = [];
  if (timeline.narrationPath) {
    inputs.push("-i", timeline.narrationPath);
    filters.push(
      `[${beds.length + 1}:a]aformat=sample_rates=48000:channel_layouts=stereo,apad,atrim=0:${duration},volume=1[n]`,
    );
    beds.push("[n]");
  }
  if (timeline.musicPath) {
    inputs.push("-i", timeline.musicPath);
    // A track shorter than the film is looped, so the film never ends in silence.
    const musicS = (await probe(timeline.musicPath).catch(() => null))
      ?.duration;
    filters.push(
      ...musicBedFilters({
        input: beds.length + 1,
        musicS: musicS || filmS,
        bodyS: timeline.musicBodyS,
        filmS,
        volume: bedVolume(timeline, spans, filmS, timeline.fps),
        fps: timeline.fps,
      }).filters,
    );
    beds.push("[m]");
  }
  if (cues.length) {
    const index: Record<string, number> = {};
    const files: Record<string, string | null | undefined> = {
      impact: timeline.effects?.impactPath,
      ...Object.fromEntries([...sounds].map(([path, name]) => [name, path])),
    };
    for (const [name, path] of Object.entries(files)) {
      if (!path || !cues.some((cue) => cue.name === name)) {
        continue;
      }
      inputs.push("-i", path);
      index[name] = inputs.filter((arg) => arg === "-i").length - 1;
    }
    // The effects dip under everything spoken (the scenes' voices and the narration).
    const graph = effectsGraph(cues, index, {
      volume: effectsVolume(timeline, spans, filmS, timeline.fps),
    });
    filters.push(...graph.filters);
    beds.push(graph.effects);
  }
  // Each joined segment's audio runs a few ms past its slot (AAC framing): laid on its
  // timestamps, so the film's narration, bed and effects stay on the cuts to the last scene.
  await ffmpeg([
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    ...inputs,
    "-filter_complex",
    `${filters.join(";")};[0:a]aresample=async=1:first_pts=0[scenes];[scenes]${beds.join("")}amix=inputs=${beds.length + 1}:duration=first:dropout_transition=0:normalize=0[a]`,
    "-map",
    "0:v",
    "-map",
    "[a]",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    outputPath,
  ]);
  return outputPath;
}
