/** When the film's sound effects play: the impacts and a sound building into every cut. */
import type { CutCue, EffectCue } from "./manifest-types.ts";

/** Seconds a whoosh plays before the cut it marks: its swell passes at the cut. */
export const WHOOSH_LEAD = 0.4;

/**
 * When each sound effect plays, in frames: a low impact on the opening title and on the end
 * card, a whoosh building into every cut (centred on the cut's transition). `cutSounds` gives
 * each cut its own sound ({ file, frames }, one per cut in order); without it every cut plays
 * `whoosh`. Each cue lasts its effect's length and never runs past the film.
 */
export function effectCues(
  scenes: Array<{ startFrame: number; transitionFrames?: number | null }>,
  {
    fps,
    totalFrames,
    whoosh = null,
    impact = null,
    whooshFrames = 0,
    impactFrames = 0,
    endCardStart = null,
    cutSounds = null,
  }: {
    fps: number;
    totalFrames: number;
    whoosh?: string | null;
    impact?: string | null;
    whooshFrames?: number;
    impactFrames?: number;
    endCardStart?: number | null;
    cutSounds?: Array<CutCue | undefined> | null;
  },
): Array<EffectCue> {
  const cues: Array<EffectCue> = [];
  function add(file: string | null, start: number, length: number) {
    const startFrame = Math.max(0, Math.round(start));
    const frameCount = Math.min(Math.max(1, length), totalFrames - startFrame);
    if (file && frameCount > 0) {
      cues.push({ file, startFrame, frameCount });
    }
  }
  const whooshLength = whooshFrames || Math.round(fps * 1.2);
  const impactLength = impactFrames || Math.round(fps * 2.5);
  if (impact) {
    add(impact, 0, impactLength);
  }
  for (const [cut, scene] of scenes.slice(1).entries()) {
    const sound = cutSounds?.[cut] ?? { file: whoosh, frames: whooshLength };
    const length = sound.frames || whooshLength;
    add(
      sound.file,
      scene.startFrame -
        Math.round((scene.transitionFrames ?? 0) / 2) -
        Math.min(Math.round(fps * WHOOSH_LEAD), Math.round(length / 2)),
      length,
    );
  }
  if (
    impact &&
    typeof endCardStart === "number" &&
    Number.isInteger(endCardStart)
  ) {
    add(impact, endCardStart - Math.round(fps * 0.2), impactLength);
  }
  return cues.sort((a, b) => a.startFrame - b.startFrame);
}
