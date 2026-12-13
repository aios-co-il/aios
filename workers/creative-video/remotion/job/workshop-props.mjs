// The props of a Workshop film (schema 2 and 3): its media staged next to the manifest, every
// film font copied in, and its sound, captions, end card and scenes checked.
import { copyFile, mkdir, realpath } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { assert } from "./check.mjs";
import { stageFile } from "./stage.mjs";
import { trackReaders } from "./tracks.mjs";
import {
  END_CARD_BACKGROUNDS,
  END_CARD_STYLES,
  FONT_FILES,
  FONTS,
} from "./vocabulary.mjs";
import { brandOf, stageEffects, stageScenes } from "./workshop-media.mjs";
import { sceneProps } from "./workshop-scenes.mjs";

export async function workshopProps(job) {
  const { manifest, manifestPath, sorted, totalFrames, endCardFrames } = job;
  assert(manifest.composition === "WorkshopFilm", "Invalid composition");
  const root = await realpath(dirname(resolve(manifestPath)));
  const publicDir = join(root, "public");
  await mkdir(join(publicDir, "fonts"), { recursive: true });
  // Every film font (src/workshop-fonts.ts), so the composition can set any of them.
  for (const file of FONT_FILES) {
    await copyFile(
      resolve(`public/fonts/${file}`),
      join(publicDir, `fonts/${file}`),
    );
  }
  const v3 = manifest.schemaVersion === 3;
  await stageScenes(root, publicDir, sorted, v3);
  let narration = null;
  let music = null;
  if (manifest.narration) {
    narration = await stageFile(root, publicDir, manifest.narration);
  }
  if (manifest.music) {
    music = await stageFile(root, publicDir, manifest.music);
  }
  const tracks = trackReaders(totalFrames);
  const effects = await stageEffects(root, publicDir, manifest, v3, {
    frameNo: tracks.frameNo,
    totalFrames,
  });
  const brand = await brandOf(root, publicDir, manifest, v3);
  return {
    narration,
    music,
    musicLoops: v3 && music ? tracks.musicLoopsOf(manifest.musicLoops) : null,
    musicEnvelope: v3 ? tracks.envelopeOf(manifest.musicEnvelope) : null,
    effects,
    effectsEnvelope:
      v3 && effects.length ? tracks.envelopeOf(manifest.effectsEnvelope) : null,
    captions: v3 ? tracks.captionsOf(manifest.captions) : [],
    // Motion-graphic captions (render-worker motion-captions.ts); karaoke lines otherwise.
    captionStyle:
      v3 && manifest.captionStyle === "motion" ? "motion" : "karaoke",
    font: FONTS.includes(manifest.font) ? manifest.font : null,
    endCardStyle: END_CARD_STYLES.includes(manifest.endCardStyle)
      ? manifest.endCardStyle
      : null,
    endCardBackground: END_CARD_BACKGROUNDS.includes(manifest.endCardBackground)
      ? manifest.endCardBackground
      : null,
    endCardGlass: manifest.endCardGlass === true,
    brand,
    endCardFrames,
    scenes: sorted.map((scene) => sceneProps(scene, v3)),
  };
}
