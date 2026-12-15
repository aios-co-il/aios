/** The film's frame and length as the workshop board shows them. */

import type { StoryboardScene } from "./storyboardScenes";

const FORMAT = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/;

/** The film's frame (the project's format, as the production uses it); Reels by default. */
export function filmAspect(
  payload: Record<string, unknown> | null | undefined,
) {
  const format = typeof payload?.format === "string" ? payload.format : "";
  return FORMAT.test(format.trim()) ? format.trim() : "9:16";
}

/** "9:16" → the CSS aspect-ratio "9 / 16". */
export function aspectRatioCss(format: string) {
  const match = FORMAT.exec(format.trim());
  return match ? `${match[1]} / ${match[2]}` : "9 / 16";
}

export function totalSeconds(scenes: Array<StoryboardScene>) {
  return (
    Math.round(scenes.reduce((sum, scene) => sum + scene.durationS, 0) * 10) /
    10
  );
}
