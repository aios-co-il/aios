import { spawnSync } from "node:child_process";
import { runOf } from "./fakes.ts";

/** ffmpeg helpers and the render run of the sound mixing tests. */

export const TENANT = "11111111-1111-1111-1111-111111111111";
export const ITEM = "22222222-2222-2222-2222-222222222222";
export function run() {
  return runOf({
    id: "run-1",
    tenant_id: TENANT,
    item_id: ITEM,
    stage_id: "stage-1",
    output: {},
  });
}

export const hasFfmpeg =
  spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
export function media(args: Array<string>) {
  const result = spawnSync("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    ...args,
  ]);
  if (result.status !== 0) {
    throw new Error(String(result.stderr));
  }
}
export function colorClip(file: string, color: string) {
  const picture = `color=c=${color}:s=320x240:d=2`;
  media(["-f", "lavfi", "-i", picture, "-pix_fmt", "yuv420p", file]);
  return file;
}
export function loudness(file: string, from: number, length: number) {
  const out = spawnSync(
    "ffmpeg",
    [
      "-ss",
      String(from),
      "-t",
      String(length),
      "-i",
      file,
      "-af",
      "volumedetect",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  );
  return Number(out.stderr.match(/mean_volume:\s*(-?[0-9.]+) dB/)?.[1] ?? -91);
}

/** Mean level (dB) of `file` over [from, from + length] in a narrow band around `hz`. */
export function bandDb(file: string, from: number, length: number, hz: number) {
  const out = spawnSync(
    "ffmpeg",
    [
      "-ss",
      String(from),
      "-t",
      String(length),
      "-i",
      file,
      "-af",
      `bandpass=f=${hz}:width_type=q:w=8,bandpass=f=${hz}:width_type=q:w=8,volumedetect`,
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  );
  return Number(out.stderr.match(/mean_volume:\s*(-?[0-9.]+) dB/)?.[1] ?? -91);
}
