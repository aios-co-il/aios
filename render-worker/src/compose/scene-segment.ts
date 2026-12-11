import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { probe } from "../ffmpeg.ts";
import { ffmpeg } from "./ffmpeg-run.ts";
import { overlayFilters, wrapOverlay } from "./overlay.ts";
import type { Timeline, TimelineScene } from "./types.ts";

/** One scene: the clip, fitted to the frame, with its title, and the voiceover (or silence). */
export async function segment(
  timeline: Timeline,
  scene: TimelineScene,
  index: number,
  dir: string,
) {
  const output = join(dir, `seg-${index}.mp4`);
  const duration = scene.durationS.toFixed(3);
  const fitted = join(dir, `fit-${index}.mp4`);
  const filters = [
    `scale=${timeline.width}:${timeline.height}:force_original_aspect_ratio=increase,crop=${timeline.width}:${timeline.height}`,
    // Providers cap clips at 5–15 s while a scene may run longer: hold the last frame.
    `tpad=stop_mode=clone:stop_duration=${duration}`,
  ];
  const lines = wrapOverlay(scene.overlayText).split("\n").filter(Boolean);
  const lineFiles: Array<string> = [];
  for (const [line, text] of lines.entries()) {
    const file = join(dir, `title-${index}-${line}.txt`);
    await writeFile(file, text);
    lineFiles.push(file);
  }
  filters.push(...overlayFilters(lineFiles));
  await ffmpeg([
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-i",
    scene.clipPath,
    "-t",
    duration,
    "-vf",
    filters.join(","),
    "-an",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(timeline.fps),
    fitted,
  ]);
  // Voiceover first; otherwise the clip's own sound (engines that generate audio), else silence.
  const clipHasAudio =
    !scene.voicePath &&
    !scene.muteClip &&
    (await probe(scene.clipPath).catch(() => null))?.hasAudio;
  const audioArgs = scene.voicePath
    ? ["-i", scene.voicePath]
    : clipHasAudio
      ? ["-i", scene.clipPath]
      : [
          "-f",
          "lavfi",
          "-i",
          "anullsrc=channel_layout=stereo:sample_rate=48000",
        ];
  await ffmpeg([
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-i",
    fitted,
    ...audioArgs,
    "-filter_complex",
    // Every segment gets the same audio layout (stereo 48 kHz), so the stream copy in the
    // concat step never joins mono voice segments with stereo silent ones.
    `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,apad,atrim=0:${duration},asetpts=PTS-STARTPTS[a]`,
    "-map",
    "0:v",
    "-map",
    "[a]",
    "-t",
    duration,
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-shortest",
    output,
  ]);
  return output;
}
