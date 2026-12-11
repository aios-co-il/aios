import { WHOOSH_LEAD } from "./workshop-edit.ts";

/**
 * When each sound effect plays in the ffmpeg edit, in seconds: an impact at the opening title
 * and on the end card, a whoosh building into every cut. `cutSounds` names each cut's own
 * sound (one per cut in order); without it every cut plays the whoosh.
 */
export function fallbackEffectCues(
  lengths: Array<number>,
  {
    whoosh = false,
    impact = false,
    endCardS = null,
    cutSounds = null,
  }: {
    whoosh?: boolean;
    impact?: boolean;
    endCardS?: number | null;
    cutSounds?: Array<string | undefined> | null;
  } = {},
) {
  const cues: Array<{ name: string; atS: number }> = [];
  if (impact) {
    cues.push({ name: "impact", atS: 0 });
  }
  let at = 0;
  for (const [index, length] of lengths.entries()) {
    const name =
      index > 0 ? (cutSounds?.[index - 1] ?? (whoosh ? "whoosh" : null)) : null;
    if (name) {
      cues.push({ name, atS: Math.max(0, at - WHOOSH_LEAD) });
    }
    at += length;
  }
  if (
    impact &&
    typeof endCardS === "number" &&
    Number.isFinite(endCardS) &&
    endCardS > 0
  ) {
    cues.push({ name: "impact", atS: Math.max(0, endCardS - 0.2) });
  }
  return cues.map((cue) => ({
    ...cue,
    atS: Math.round(cue.atS * 1000) / 1000,
  }));
}

const STEREO = "aformat=sample_rates=48000:channel_layouts=stereo";

/**
 * The filter graph that lays the effects into the film as `[fx]`. `index` maps an effect name to
 * its ffmpeg input. Every cue is a delayed copy of its effect; together they follow `volume` (a
 * level, or an expression of t: effectsVolume's envelope, up between lines and down under the
 * voice), the ffmpeg counterpart of the Remotion edit's effect envelope.
 */
export function effectsGraph(
  cues: Array<{ name: string; atS: number }>,
  index: Record<string, number>,
  { volume = 1 }: { volume?: number | string } = {},
) {
  const filters: Array<string> = [];
  const parts: Array<string> = [];
  for (const [name, input] of Object.entries(index)) {
    const mine = cues.filter((cue) => cue.name === name);
    if (!mine.length) {
      continue;
    }
    const copies = mine.map((_, i) => `[${name}_${i}]`);
    filters.push(
      `[${input}:a]${STEREO},asplit=${mine.length}${copies.join("")}`,
    );
    for (const [i, cue] of mine.entries()) {
      filters.push(
        `${copies[i]}adelay=${Math.round(cue.atS * 1000)}:all=1[${name}_d${i}]`,
      );
      parts.push(`[${name}_d${i}]`);
    }
  }
  const level =
    typeof volume === "number"
      ? `volume=${volume}`
      : `volume='${volume}':eval=frame`;
  // Sample-count timestamps after the mix, so the level's t is film time.
  filters.push(
    `${parts.join("")}amix=inputs=${parts.length}:duration=longest:dropout_transition=0:normalize=0,asetpts=N/SR/TB,${level}[fx]`,
  );
  return { filters, effects: "[fx]" };
}
