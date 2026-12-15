import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ffmpeg } from "./ffmpeg-run.ts";

/** Joins the segment files, in order, into dir/picture.mp4 without re-encoding. */
export async function concatSegments(segments: Array<string>, dir: string) {
  const list = join(dir, "list.txt");
  await writeFile(
    list,
    segments
      .map((file) => `file '${file.replaceAll("'", "'\\''")}'`)
      .join("\n"),
  );
  const picture = join(dir, "picture.mp4");
  await ffmpeg([
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    list,
    "-c",
    "copy",
    picture,
  ]);
  return picture;
}
