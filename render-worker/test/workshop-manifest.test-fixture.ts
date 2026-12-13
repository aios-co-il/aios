import { sceneOf } from "./fakes.ts";
import type { TimelineScene } from "../src/compose/types.ts";

// A timeline scene and narration word timings for the workshop manifest tests.

export function scene(id: string, extra: Partial<TimelineScene> = {}) {
  return sceneOf({
    id,
    clipPath: `/tmp/${id}.mp4`,
    stillPath: `/tmp/${id}.png`,
    clipProvider: "mock",
    overlayText: id,
    durationS: 2,
    ...extra,
  });
}

// "שלום עולם" spoken over 0–1 s: the ElevenLabs /with-timestamps character alignment.
export const alignment = {
  characters: [..."שלום עולם"],
  character_start_times_seconds: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
  character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1],
};
