// Stages a Workshop film's media in the bundle's public folder: each scene's picture, voice
// and move, the sound effects and the brand logo, checking each scene's timing on the way.
import { assert } from "./check.mjs";
import { stageFile } from "./stage.mjs";
import { text } from "./tracks.mjs";
import { FONT, HEX, MOVES, TRANSITIONS } from "./vocabulary.mjs";

export async function stageScenes(root, publicDir, sorted, v3) {
  for (const scene of sorted) {
    const still = scene.still || null;
    const clip = scene.clip || null;
    assert(still || clip, "Scene needs a still or a clip");
    assert(!(still && clip), "Scene has both a still and a clip");
    if (still) {
      await stageFile(root, publicDir, still);
    }
    if (clip) {
      await stageFile(root, publicDir, clip);
    }
    if (v3 && scene.voice) {
      await stageFile(root, publicDir, scene.voice);
    }
    // After a line lip-synced on the still: the scene's animated clip (the skin's move).
    if (v3 && scene.moveClip) {
      assert(clip && scene.lipsync === true, "A move needs a talking clip");
      assert(
        Number.isInteger(scene.moveFrom) &&
          scene.moveFrom >= 0 &&
          scene.moveFrom < scene.frameCount + (scene.transitionFrames ?? 0) &&
          Number.isInteger(scene.moveFrames) &&
          scene.moveFrames > 0,
        "Invalid move timing",
      );
      await stageFile(root, publicDir, scene.moveClip);
    }
    assert(MOVES.includes(scene.move), "Invalid camera move");
    if (v3) {
      assert(
        !scene.transition || TRANSITIONS.includes(scene.transition),
        "Invalid transition",
      );
      assert(
        scene.transitionFrames === undefined ||
          (Number.isInteger(scene.transitionFrames) &&
            scene.transitionFrames >= 0 &&
            scene.transitionFrames <= scene.frameCount),
        "Invalid transition length",
      );
    }
  }
}

/** Sound design: short effects at set frames, each inside the film. */
export async function stageEffects(root, publicDir, manifest, v3, frames) {
  const { frameNo, totalFrames } = frames;
  const effects = [];
  if (v3 && manifest.effects !== undefined) {
    assert(
      Array.isArray(manifest.effects) && manifest.effects.length <= 200,
      "Invalid effects",
    );
    const staged = new Set();
    for (const cue of manifest.effects) {
      assert(
        frameNo(cue?.startFrame) &&
          Number.isInteger(cue?.frameCount) &&
          cue.frameCount > 0 &&
          cue.startFrame + cue.frameCount <= totalFrames,
        "Invalid effect timing",
      );
      if (!staged.has(cue.file)) {
        await stageFile(root, publicDir, cue.file);
        staged.add(cue.file);
      }
      effects.push({
        file: cue.file,
        startFrame: cue.startFrame,
        frameCount: cue.frameCount,
      });
    }
  }
  return effects;
}

export async function brandOf(root, publicDir, manifest, v3) {
  if (!v3 || !manifest.brand) {
    return null;
  }
  const b = manifest.brand;
  return {
    primaryColor: HEX.test(b.primaryColor ?? "") ? b.primaryColor : null,
    secondaryColor: HEX.test(b.secondaryColor ?? "") ? b.secondaryColor : null,
    logo: b.logo ? await stageFile(root, publicDir, b.logo) : null,
    fontFamily: FONT.test(b.fontFamily ?? "") ? b.fontFamily : null,
    ctaText: b.ctaText ? text(b.ctaText, 120) : null,
    // The call to action already wrapped into at most three lines.
    ctaLines:
      Array.isArray(b.ctaLines) && b.ctaLines.length
        ? b.ctaLines.slice(0, 3).map((line) => text(line, 120))
        : null,
    ctaUrl: b.ctaUrl ? text(b.ctaUrl, 120) : null,
  };
}
