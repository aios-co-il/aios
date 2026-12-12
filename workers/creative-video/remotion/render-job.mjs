import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia } from "@remotion/renderer";
import { assert, checkedTiming } from "./job/check.mjs";
import { workshopProps } from "./job/workshop-props.mjs";

const [manifestPath, outputPath] = process.argv.slice(2);
if (!manifestPath || !outputPath) {
  console.error("Usage: node render-job.mjs manifest.json output.mp4");
  process.exit(2);
}

const manifest = JSON.parse(await readFile(resolve(manifestPath), "utf8"));
const { sorted, endCardFrames, totalFrames } = checkedTiming(manifest);

let props;
let compositionId;
if (manifest.schemaVersion === 1) {
  compositionId = "CarmenVideo";
  props = {
    title: "CARMEN MARKETING OS",
    scenes: sorted.map((scene, index) => ({
      id: scene.id,
      durationFrames: scene.frameCount,
      kind: ["sink", "chaos", "arrival", "lift", "surface", "cta"][
        Math.min(index, 5)
      ],
      caption: String(scene.overlayText || scene.title || "").slice(0, 500),
    })),
  };
} else {
  props = await workshopProps({
    manifest,
    manifestPath,
    sorted,
    totalFrames,
    endCardFrames,
  });
  compositionId = "WorkshopFilm";
}

const entry = resolve("src/index.ts");
const bundleOptions = { entryPoint: entry };
if (manifest.schemaVersion >= 2) {
  bundleOptions.publicDir = join(
    await realpath(dirname(resolve(manifestPath))),
    "public",
  );
}
const serveUrl = await bundle(bundleOptions);
const compositions = await getCompositions(serveUrl, { inputProps: props });
const composition = compositions.find((item) => item.id === compositionId);
assert(composition, "Missing composition");
const output = resolve(outputPath);
await mkdir(dirname(output), { recursive: true });
await renderMedia({
  composition: {
    ...composition,
    width: manifest.width,
    height: manifest.height,
    durationInFrames: totalFrames,
    fps: 30,
  },
  serveUrl,
  codec: "h264",
  // Promo quality: near-transparent x264, broadly playable 4:2:0, clear AAC.
  crf: 18,
  x264Preset: "medium",
  pixelFormat: "yuv420p",
  audioCodec: "aac",
  audioBitrate: "192k",
  imageFormat: "jpeg",
  jpegQuality: 92,
  outputLocation: output,
  inputProps: props,
  concurrency: 2,
});
await writeFile(
  output + ".json",
  JSON.stringify(
    {
      status: "completed",
      composition: compositionId,
      frames: totalFrames,
      fps: 30,
      width: manifest.width,
      height: manifest.height,
    },
    null,
    2,
  ),
);
console.log(output);
