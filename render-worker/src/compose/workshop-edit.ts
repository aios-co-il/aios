/** Edit decisions for the Workshop film: transitions, scene lengths and the music mix. */

import { SCENE_TRANSITIONS } from "./film-look.ts";
import type { Span } from "./types.ts";

export const WORKSHOP_TRANSITIONS = ["crossfade", "slide", "zoom", "wipe"];
const ALL_TRANSITIONS = new Set(SCENE_TRANSITIONS);
const MAX_TRANSITION_FRAMES = 15;
/** A whip and a glitch are short and sharp; a ripple takes its time to spread. */
const FRAMES_OF: Record<string, number> = { whip: 9, glitch: 8, ripple: 20 };

export const MIX = {
  music: 0.2,
  musicDucked: 0.06,
  clipSolo: 0.9,
  clipUnderSpeech: 0.15,
  // The sound effects' gains are the trailer mix's (mixProfile in music-bed.ts).
};

/** The transition into scene `index`; the first scene opens from black. */
export function sceneTransition(index: number, requested?: unknown) {
  if (index === 0) {
    return "cut";
  }
  if (typeof requested === "string" && ALL_TRANSITIONS.has(requested)) {
    return requested;
  }
  return WORKSHOP_TRANSITIONS[(index - 1) % WORKSHOP_TRANSITIONS.length];
}

/** Overlap frames between two scenes: at most a third of either scene. */
export function transitionFrames(
  previous: number,
  current: number,
  type: string,
) {
  if (type === "cut" || !previous) {
    return 0;
  }
  return Math.max(
    0,
    Math.min(
      FRAMES_OF[type] ?? MAX_TRANSITION_FRAMES,
      Math.floor(previous / 3),
      Math.floor(current / 3),
    ),
  );
}

/**
 * Stretches scene lengths in proportion so the pictures last at least `minTotal` frames.
 * Speech is never cut: the last scene absorbs rounding.
 */
export function fitScenes(frameCounts: Array<number>, minTotal: number) {
  const total = frameCounts.reduce((sum, n) => sum + n, 0);
  if (!frameCounts.length || !(minTotal > total)) {
    return [...frameCounts];
  }
  const scaled = frameCounts.map((n) => Math.floor((n * minTotal) / total));
  const used = scaled.reduce((sum, n) => sum + n, 0);
  scaled[scaled.length - 1] += Math.ceil(minTotal) - used;
  return scaled;
}

/** Speaking spans [start, end) in frames, joined when the pause is shorter than `gap`. */
export function speechSpans(spans: Array<Span>, gap = 18) {
  const sorted = spans
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);
  const merged: Array<Span> = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start - last[1] <= gap) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

/**
 * Music volume keyframes ({ frames, volumes }, strictly increasing frames): the bed dips
 * under every speaking span and comes back up between them. Fades are applied on top.
 * Pauses shorter than the ramps (plus `hold`) keep the bed down.
 */
export function musicEnvelope(
  spans: Array<Span>,
  totalFrames: number,
  {
    base = MIX.music,
    ducked = MIX.musicDucked,
    attack = 8,
    release = 14,
    hold = 0,
  } = {},
) {
  const points: Array<Span> = [[0, base]];
  for (const [start, end] of speechSpans(spans, attack + release + hold)) {
    const s = Math.max(0, start);
    const e = Math.min(totalFrames, end);
    if (e <= s) {
      continue;
    }
    // Speech from the first frames: the film opens already under the voice.
    points.push(
      s - attack > 0 ? [s - attack, base] : [0, ducked],
      [s, ducked],
      [e, ducked],
    );
    points.push([e + release, base]);
  }
  points.push([totalFrames, base]);
  const frames: Array<number> = [];
  const volumes: Array<number> = [];
  for (const [frame, volume] of points) {
    if (frame > totalFrames) {
      continue;
    }
    const at = frames.length - 1;
    if (at >= 0 && frame <= frames[at]) {
      // Same frame: the later (ducked) value wins, so speech is never under a loud bed.
      volumes[at] = Math.min(volumes[at], volume);
      continue;
    }
    frames.push(frame);
    volumes.push(volume);
  }
  return { frames, volumes };
}

/** True when any speaking span overlaps [start, end). */
export const speaks = (spans: Array<Span>, start: number, end: number) =>
  spans.some(([s, e]) => s < end && e > start);
