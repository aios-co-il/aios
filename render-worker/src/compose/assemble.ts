import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { concatSegments } from "./concat.ts";
import { fallbackEffectCues } from "./effects-mix.ts";
import { endCardSegment } from "./end-card-segment.ts";
import { hasEndCard } from "./end-card.ts";
import { ffmpeg } from "./ffmpeg-run.ts";
import { mixFilm } from "./film-mix.ts";
import { sceneLengths } from "./scene-lengths.ts";
import { segment } from "./scene-segment.ts";
import { prepareSound } from "./sound-prep.ts";
import type { Timeline } from "./types.ts";

/** Concatenates the segments and lays the music bed under the voice. */
export async function assembleFilm(
  source: Timeline,
  outputPath: string,
  {
    prepare = prepareSound,
  }: { prepare?: (timeline: Timeline, dir: string) => Promise<Timeline> } = {},
) {
  if (!source.scenes.length) {
    throw new Error("render: no approved clips");
  }
  const dir = join(outputPath, "..", "segments");
  await mkdir(dir, { recursive: true });
  // Music and effects levelled first (sound-prep.ts), like the Remotion edit.
  const timeline = await prepare(source, join(dir, "sound"));
  const { lengths, spans } = await sceneLengths(timeline);
  const segments: Array<string> = [];
  for (const [index, scene] of timeline.scenes.entries()) {
    segments.push(
      await segment(
        timeline,
        { ...scene, durationS: lengths[index] },
        index,
        dir,
      ),
    );
  }
  // The closing card (logo, call to action, website) after the last scene.
  const scenesS = lengths.reduce((sum, length) => sum + length, 0);
  const brand = timeline.brand;
  const endCard = hasEndCard(brand);
  if (endCard) {
    segments.push(await endCardSegment(timeline, brand, segments.length, dir));
  }
  const picture = await concatSegments(segments, dir);
  // Each cut plays its own sound (the timeline's plan), as in the Remotion edit; a file two
  // cuts share is one input.
  const sounds = new Map<string, string>();
  const cutSounds = (timeline.effects?.cuts ?? [])
    .slice(0, lengths.length - 1)
    .map(({ path }) => {
      if (!sounds.has(path)) {
        sounds.set(path, `cut${sounds.size}`);
      }
      return sounds.get(path);
    });
  const cues = fallbackEffectCues(lengths, {
    impact: Boolean(timeline.effects?.impactPath),
    endCardS: endCard ? scenesS : null,
    cutSounds,
  });
  if (!timeline.narrationPath && !timeline.musicPath && !cues.length) {
    await ffmpeg([
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-i",
      picture,
      "-c",
      "copy",
      outputPath,
    ]);
    return outputPath;
  }
  return mixFilm(timeline, picture, outputPath, {
    scenesS,
    spans,
    cues,
    sounds,
  });
}
