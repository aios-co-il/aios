/** The note a clip page shows when the worker animated it with another engine than the chosen one. */

import type { WorkshopArtifact } from "./workshopFeedModel";

const CLIP_ENGINE: Record<string, string> = {
  elevenlabs: "ElevenLabs",
  higgsfield: "Higgsfield",
  kling: "Kling",
  mock: "מנוע התצוגה החינמי",
};

function engineName(value: unknown) {
  return typeof value === "string" ? (CLIP_ENGINE[value] ?? value) : "";
}

/** When the worker could not use the chosen engine for a clip, the page says what it used instead. */
export function fallbackNote(artifact: WorkshopArtifact): string | null {
  const from = engineName(artifact.meta.fallback_from);
  if (!from) {
    return null;
  }
  const used = engineName(artifact.meta.provider);
  return used
    ? `הונפש ב${used} במקום ${from}`
    : `הונפש במנוע אחר במקום ${from}`;
}
